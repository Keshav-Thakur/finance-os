import os
import sys
import pytest

# allow importing parser from services.data
sys.path.append(os.path.dirname(__file__))
from parser import load_mapping, parse_csv

def test_load_mapping():
    m = load_mapping('hdfc_bank_statement')
    assert m is not None

def test_parse_csv_basic():
    p = os.path.join(os.path.dirname(__file__), 'hdfc_sample.csv')
    rows = parse_csv(p)
    assert len(rows) >= 1
    assert 'row_hash' in rows[0]
