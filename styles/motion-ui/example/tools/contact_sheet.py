"""Wrapper to Motion UI v3 shared contact_sheet.py — tiles key timestamps into a labelled review grid."""
import os
import runpy
import sys

SHARED = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'shared', 'contact_sheet.py'))
if os.path.exists(SHARED):
    runpy.run_path(SHARED, run_name='__main__')
else:
    raise SystemExit(f'Missing shared contact_sheet.py at {SHARED}')
