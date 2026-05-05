"""CSV Parser for finance-os

Features implemented:
- load vendor mappings (design/vendor-mappings.yaml)
- mapping_name parameter support
- configurable header skip
- debit/credit handling and tx_type handling
- parse_amount with sign and currency detection
- header-name based column lookup
- common Indian date formats normalization
- deterministic row_hash computed from normalized fields
"""
import csv
import hashlib
import json
import re
import itertools
from pathlib import Path
from datetime import datetime

MAPPINGS_DIR = Path(__file__).resolve().parent.parent.parent / 'design'


def load_mapping(name):
    path = MAPPINGS_DIR / 'vendor-mappings.yaml'
    if not path.exists():
        return None
    try:
        import yaml
        with open(path, 'r') as f:
            data = yaml.safe_load(f)
        # validate structure
        if isinstance(data, list):
            for entry in data:
                if entry.get('name') == name:
                    # ensure columns is a dict, otherwise fallback
                    cols = entry.get('columns')
                    if isinstance(cols, dict):
                        return entry
                    # fallthrough to manual parser
        # if yaml did not yield expected structure, fall back
    except Exception:
        pass
    # fallback: naive parser for our simple YAML format
    txt = path.read_text()
    lines = txt.splitlines()
    import re
    i = 0
    while i < len(lines):
        line = lines[i]
        m = re.match(r"^\s*-\s*name:\s*(\S+)", line)
        if m and m.group(1) == name:
            # capture block until next top-level '- ' or EOF
            base_indent = len(line) - len(line.lstrip(' '))
            block = []
            i += 1
            while i < len(lines):
                nxt = lines[i]
                # next top-level mapping
                if re.match(r"^\s*-\s*name:\s*\S+", nxt):
                    break
                block.append(nxt)
                i += 1
            # parse block into mapping
            mapping = {'name': name}
            current_key = None
            for b in block:
                # detect nested key by indentation
                if re.match(r"^\s*\w+:\s*$", b):
                    current_key = b.split(':', 1)[0].strip()
                    mapping[current_key] = {}
                    continue
                if ':' in b:
                    k, v = b.split(':', 1)
                    k = k.strip()
                    v = v.strip().strip("'")
                    # attach either to top-level or current nested
                    if current_key and re.match(r"^\s{4,}\S", b):
                        # nested
                        try:
                            mapping[current_key][k] = int(v)
                        except Exception:
                            mapping[current_key][k] = v
                    else:
                        try:
                            mapping[k] = int(v)
                        except Exception:
                            mapping[k] = v
            return mapping
        i += 1
    return None


CURRENCY_RE = re.compile(r'([₹$£€]|Rs\.?|INR)')
DATE_FORMATS = ['%d-%m-%Y', '%d/%m/%Y', '%Y-%m-%d']


def parse_date(raw):
    if raw is None:
        return None
    s = str(raw).strip()
    if s == '':
        return None
    # try common formats
    for fmt in DATE_FORMATS:
        try:
            dt = datetime.strptime(s, fmt)
            return dt.date().isoformat()
        except Exception:
            continue
    # try more forgiving parse: swap day/month if looks like numbers with - or /
    m = re.match(r"^(\d{1,2})[\-/](\d{1,2})[\-/](\d{2,4})$", s)
    if m:
        d, mo, y = m.groups()
        try:
            dt = datetime(int(y), int(mo), int(d))
            return dt.date().isoformat()
        except Exception:
            pass
    # unknown format -> return original trimmed
    return s


def parse_amount(raw):
    if raw is None:
        return (None, None)
    s = str(raw).strip()
    if s == '':
        return (None, None)
    # detect currency
    cur = None
    m = CURRENCY_RE.search(s)
    if m:
        cur = m.group(1)
    # handle parentheses for negative
    negative = False
    if s.startswith('(') and s.endswith(')'):
        negative = True
        s = s[1:-1]
    # remove currency symbols and commas and plus signs
    s_clean = re.sub(r'[₹$£€,\s]|Rs\.?|INR', '', s)
    if s_clean.startswith('-'):
        negative = True
        s_clean = s_clean.lstrip('-')
    try:
        amount = float(s_clean)
    except Exception:
        # fallback: try to find number inside
        m = re.search(r"-?[0-9,]+\.?[0-9]*", s)
        if not m:
            return (None, cur)
        amount = float(m.group(0).replace(',', ''))
        if m.group(0).startswith('-'):
            negative = True
    if negative:
        amount = -abs(amount)
    return (amount, cur)


def _deterministic_row_hash(source_file, normalized_row, parser_version='v3'):
    # Do not include the source file path in the hash — hashes must be stable
    # across uploads of the same content. Only use normalized fields + parser
    # version to compute a deterministic row identifier.
    h = hashlib.sha256()
    # ensure deterministic ordering of fields
    obj = {
        'date': normalized_row.get('date'),
        'description': normalized_row.get('description'),
        'amount': normalized_row.get('amount'),
        'currency': normalized_row.get('currency'),
        'vendor': normalized_row.get('vendor'),
    }
    h.update(json.dumps(obj, sort_keys=True, separators=(',', ':')).encode())
    h.update(parser_version.encode())
    return h.hexdigest()


def _clean_header_cell(s):
    return re.sub(r'[^a-z0-9]', '', str(s or '').lower())


def parse_csv(file_path, mapping_name=None, header_rows=None):
    """Parse CSV into normalized records.

    mapping_name: optional name from design/vendor-mappings.yaml
    header_rows: override mapping skip_rows; default 0
    """
    mapping = None
    if mapping_name:
        mapping = load_mapping(mapping_name)
    # determine skip rows
    skip = 0
    if header_rows is not None:
        skip = int(header_rows)
    elif mapping and mapping.get('skip_rows'):
        skip = int(mapping.get('skip_rows'))

    normalized = []
    with open(file_path, newline='') as csvfile:
        reader = csv.reader(csvfile)
        for _ in range(skip):
            try:
                next(reader)
            except StopIteration:
                break

        cols = mapping.get('columns') if mapping else None
        # detect if any mapping values are header names (strings)
        need_header = False
        header_row = None
        if cols:
            for v in cols.values():
                if isinstance(v, str):
                    need_header = True
                    break
        # peek at next row and decide whether it's a header or first data row
        first_row = next(reader, None)
        if first_row is None:
            return []

        def is_header_row(row):
            if not cols:
                return False
            # check against string-based column names if provided
            header_tokens = [ _clean_header_cell(v) for v in cols.values() if isinstance(v, str) ]
            for cell in row:
                cc = _clean_header_cell(cell)
                for ht in header_tokens:
                    if ht and (cc == ht or ht in cc or cc in ht):
                        return True
            # fallback heuristic: many alphabetic cells and few digits
            alpha = sum(bool(re.search(r"[A-Za-z]", str(c))) for c in row)
            digits = sum(bool(re.search(r"\d", str(c))) for c in row)
            if alpha >= max(1, len(row)//2) and digits < 2:
                return True
            return False

        # decide header_row and the iterator of data rows
        if need_header:
            if is_header_row(first_row):
                header_row = first_row
                rows_iter = reader
            else:
                header_row = None
                rows_iter = itertools.chain([first_row], reader)
        else:
            # mapping uses numeric indices; still detect and skip header-like rows
            if is_header_row(first_row):
                header_row = first_row
                rows_iter = reader
            else:
                header_row = None
                rows_iter = itertools.chain([first_row], reader)

        def find_header_index(name, header_row):
            if header_row is None:
                return None
            target = _clean_header_cell(name)
            for idx, cell in enumerate(header_row):
                if _clean_header_cell(cell) == target:
                    return idx
            # fallback: contains
            for idx, cell in enumerate(header_row):
                if target in _clean_header_cell(cell):
                    return idx
            return None

        def get_col_from_row(row, key):
            if not cols:
                return None
            val = cols.get(key)
            if isinstance(val, int):
                idx = val
                return row[idx] if idx < len(row) else ''
            if isinstance(val, str):
                idx = find_header_index(val, header_row)
                if idx is not None and idx < len(row):
                    return row[idx]
                return ''
            return None

        for r in rows_iter:
            # basic fields
            date_raw = None
            description = ''
            currency = None
            amount = None
            vendor = mapping.get('vendor') if mapping else None

            # date
            if cols and 'date' in cols:
                date_raw = get_col_from_row(r, 'date')
            else:
                date_raw = r[0] if len(r) > 0 else None
            date = parse_date(date_raw) if date_raw is not None else None

            # description
            if cols and 'description' in cols:
                desc_raw = get_col_from_row(r, 'description')
                description = desc_raw.strip() if desc_raw is not None else ''
            else:
                description = r[1].strip() if len(r) > 1 else ''

            # amount detection
            amount_raw = None
            if cols and 'amount' in cols:
                amount_raw = get_col_from_row(r, 'amount')
            debit_raw = None
            credit_raw = None
            if cols and 'debit' in cols:
                debit_raw = get_col_from_row(r, 'debit')
            if cols and 'credit' in cols:
                credit_raw = get_col_from_row(r, 'credit')
            tx_type_raw = None
            if cols and 'tx_type' in cols:
                tx_type_raw = get_col_from_row(r, 'tx_type')

            # heuristic: if debit/credit columns provided, prefer them
            if debit_raw and str(debit_raw).strip() != '':
                a, c = parse_amount(debit_raw)
                amount = -abs(a) if a is not None else None
                currency = currency or c
            elif credit_raw and str(credit_raw).strip() != '':
                a, c = parse_amount(credit_raw)
                amount = abs(a) if a is not None else None
                currency = currency or c
            elif amount_raw is not None:
                a, c = parse_amount(amount_raw)
                amount = a
                currency = currency or c
                if amount is not None and amount >= 0:
                    neg_found = False
                    numeric_candidates = []
                    def looks_like_money(s):
                        if not s:
                            return False
                        if '/' in s:
                            return False
                        if not re.search(r"\d", s):
                            return False
                        if '.' in s or ',' in s or CURRENCY_RE.search(s) or '(' in s or ')' in s or s.strip().startswith('-'):
                            return True
                        return False
                    for cell in r:
                        aa, _c = parse_amount(cell)
                        if aa is not None and looks_like_money(cell):
                            numeric_candidates.append((aa, _c))
                            if aa < 0:
                                amount = aa
                                currency = currency or _c
                                neg_found = True
                                break
                    if not neg_found and len(numeric_candidates) >= 1:
                        numeric_candidates.sort(key=lambda x: abs(x[0]))
                        amount = numeric_candidates[0][0]
                        currency = currency or numeric_candidates[0][1]
            else:
                cand = None
                if len(r) >= 3:
                    cand = r[2]
                elif len(r) >= 2:
                    cand = r[1]
                if cand is not None:
                    a, c = parse_amount(cand)
                    amount = a
                    currency = currency or c

            # if tx_type present, adjust sign
            if tx_type_raw:
                tt = str(tx_type_raw).strip().upper()
                if tt in ('DR', 'DEBIT'):
                    if amount is not None:
                        amount = -abs(amount)
                elif tt in ('CR', 'CREDIT'):
                    if amount is not None:
                        amount = abs(amount)

            # description heuristic
            if description and parse_amount(description)[0] is not None:
                for cell in r:
                    cell = cell.strip()
                    a, _ = parse_amount(cell)
                    if '/' in cell:
                        continue
                    if a is None and cell:
                        description = cell
                        break

            norm = {
                'date': date,
                'description': description,
                'amount': amount,
                'currency': currency,
                'vendor': vendor,
            }
            norm['row_hash'] = _deterministic_row_hash(file_path, norm)
            normalized.append(norm)
    return normalized


if __name__ == '__main__':
    import sys
    p = sys.argv[1]
    out = parse_csv(p)
    print(json.dumps(out, indent=2))