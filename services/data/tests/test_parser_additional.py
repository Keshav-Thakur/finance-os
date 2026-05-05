import os
import sys
from pathlib import Path

# make services/data importable
TEST_DIR = os.path.dirname(__file__)
ROOT = os.path.abspath(os.path.join(TEST_DIR, '..'))
sys.path.append(ROOT)

from parser import load_mapping, parse_csv


def test_sbi_header_skip_and_parsing():
    mapping = load_mapping('sbi_bank_statement')
    assert mapping is not None
    sample = os.path.join(ROOT, 'samples', 'sbi.csv')
    rows = parse_csv(sample, mapping_name='sbi_bank_statement')
    # 3 rows in sample (one has missing amount)
    assert len(rows) == 3
    # first row amount should be negative
    assert rows[0]['amount'] == -2500.0
    # second row positive
    assert rows[1]['amount'] == 10000.0


def test_invalid_row_amount_none():
    sample = os.path.join(ROOT, 'samples', 'sbi.csv')
    rows = parse_csv(sample, mapping_name='sbi_bank_statement')
    # third row has missing amount -> amount is None and does not raise
    assert rows[2]['amount'] is None


def test_idempotent_hashes():
    sample = os.path.join(ROOT, 'samples', 'hdfc.csv')
    rows1 = parse_csv(sample, mapping_name='hdfc_bank_statement')
    rows2 = parse_csv(sample, mapping_name='hdfc_bank_statement')
    assert len(rows1) == len(rows2)
    for a, b in zip(rows1, rows2):
        assert a['row_hash'] == b['row_hash']
