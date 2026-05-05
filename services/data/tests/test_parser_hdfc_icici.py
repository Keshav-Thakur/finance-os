import os
import sys
import pytest
from pathlib import Path

# make services/data importable
TEST_DIR = os.path.dirname(__file__)
ROOT = os.path.abspath(os.path.join(TEST_DIR, '..'))
sys.path.append(ROOT)

from parser import load_mapping, parse_csv


def test_hdfc_parse_amount_and_sign():
    mapping = load_mapping('hdfc_bank_statement')
    assert mapping is not None
    sample = os.path.join(ROOT, 'samples', 'hdfc.csv')
    rows = parse_csv(sample, mapping_name='hdfc_bank_statement')
    assert len(rows) == 2
    # first row was negative in sample
    assert rows[0]['amount'] == -1250.0
    assert rows[1]['amount'] == 50000.0
    assert 'row_hash' in rows[0]


def test_icici_tx_type_signing_and_hash():
    mapping = load_mapping('icici_bank_statement')
    assert mapping is not None
    sample = os.path.join(ROOT, 'samples', 'icici.csv')
    rows = parse_csv(sample, mapping_name='icici_bank_statement')
    assert len(rows) == 2
    # CR should be positive, DR negative
    assert rows[0]['amount'] == 50000.0
    assert rows[1]['amount'] == -120.5
    # deterministic row_hash
    rows2 = parse_csv(sample, mapping_name='icici_bank_statement')
    assert rows[0]['row_hash'] == rows2[0]['row_hash']
