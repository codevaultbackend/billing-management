from datetime import date, datetime, timezone
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import Mock, patch
from uuid import uuid4

from django.test import SimpleTestCase

from .google_sheets import (
    HEADERS,
    SheetSyncError,
    _ensure_sheet,
    _write_invoice,
    month_title
)


# ==========================================
# SAMPLE INVOICE
# ==========================================

def sample_invoice():

    return SimpleNamespace(

        pk=uuid4(),

        sheet_spreadsheet_id="example-id",

        sheet_tab="December 2026",

        sheet_row=2,

        invoice_number="INV-0001",

        invoice_date=date(2026, 12, 24),

        company_details={
            "name": "Example Company"
        },

        buyer_details={
            "name": "=literal text",
            "gstin": "TEST"
        },

        consignee_details={
            "name": "Example Buyer"
        },

        get_tax_type_display=lambda: "CGST + SGST",

        subtotal=Decimal("10000"),

        discount=Decimal("0"),

        taxable_amount=Decimal("10000"),

        cgst=Decimal("900"),

        sgst=Decimal("900"),

        igst=Decimal("0"),

        total_tax=Decimal("1800"),

        round_off=Decimal("0"),

        total_amount=Decimal("11800"),

        created_at=datetime(

            2026,

            12,

            24,

            tzinfo=timezone.utc

        )

    )


# ==========================================
# MOCK GOOGLE SHEETS CLIENT
# ==========================================

def fake_client(header=None, target=None, ids=None):

    client = Mock()

    values = (

        client.spreadsheets.return_value

        .values.return_value

    )

    values.batchGet.return_value.execute.return_value = {

        "valueRanges": [

            {"values": [header]} if header else {},

            {"values": [target]} if target else {},

            {"values": ids} if ids else {},

        ]

    }

    return client, values


# ==========================================
# GOOGLE SHEETS TEST CASES
# ==========================================

class SheetExportTests(SimpleTestCase):

    # ==========================================
    # TEST MONTH GENERATION
    # ==========================================

    def test_month_from_invoice_date(self):

        self.assertEqual(

            month_title(date(2026, 12, 31)),

            "December 2026"

        )

        self.assertEqual(

            month_title(date(2027, 1, 1)),

            "January 2027"

        )

    # ==========================================
    # TEST AUTOMATIC MONTH TAB CREATION
    # ==========================================

    def test_create_missing_month_tab(self):

        client = Mock()

        sheets = client.spreadsheets.return_value

        sheets.get.return_value.execute.return_value = {

            "sheets": []

        }

        sheets.batchUpdate.return_value.execute.return_value = {

            "replies": [

                {

                    "addSheet": {

                        "properties": {

                            "sheetId": 123,

                            "title": "December 2026",

                            "gridProperties": {

                                "rowCount": 1000,

                                "columnCount": 26,

                            },

                        }

                    }

                }

            ]

        }

        _ensure_sheet(

            client,

            "example-id",

            "December 2026",

            2

        )

        body = sheets.batchUpdate.call_args.kwargs["body"]

        self.assertEqual(

            body["requests"][0]["addSheet"]["properties"]["title"],

            "December 2026"

        )

    # ==========================================
    # TEST FIRST INVOICE EXPORT
    # ==========================================

    @patch("invoices.google_sheets._ensure_sheet")
    def test_first_write_uses_raw_values_and_header(self, _ensure):

        invoice = sample_invoice()

        client, values = fake_client()

        _write_invoice(client, invoice)

        body = values.batchUpdate.call_args.kwargs["body"]

        self.assertEqual(

            body["valueInputOption"],

            "RAW"

        )

        self.assertEqual(

            body["data"][0]["values"],

            [HEADERS]

        )

        row = body["data"][1]

        self.assertEqual(

            row["range"],

            "'December 2026'!A2:S2"

        )

        self.assertEqual(

            row["values"][0][0],

            str(invoice.pk)

        )

        self.assertEqual(

            row["values"][0][4],

            "=literal text"

        )

        self.assertEqual(

            row["values"][0][17],

            11800.0

        )

    # ==========================================
    # TEST DUPLICATE PROTECTION
    # ==========================================

    @patch("invoices.google_sheets._ensure_sheet")
    def test_retry_writes_same_row_without_append(self, _ensure):

        invoice = sample_invoice()

        client, values = fake_client(

            header=HEADERS,

            target=[str(invoice.pk)],

            ids=[[str(invoice.pk)]]

        )

        _write_invoice(client, invoice)

        data = values.batchUpdate.call_args.kwargs["body"]["data"]

        self.assertEqual(
            len(data),
            1
        )

        self.assertEqual(

            data[0]["range"],

            "'December 2026'!A2:S2"

        )

        values.append.assert_not_called()

    # ==========================================
    # TEST CONFLICTING ROW PROTECTION
    # ==========================================

    @patch("invoices.google_sheets._ensure_sheet")
    def test_conflicting_row_is_not_overwritten(self, _ensure):

        client, values = fake_client(

            header=HEADERS,

            target=["other-id"]

        )

        with self.assertRaises(SheetSyncError):

            _write_invoice(

                client,

                sample_invoice()

            )

        values.batchUpdate.assert_not_called()

    # ==========================================
    # TEST EXISTING HEADER PROTECTION
    # ==========================================

    @patch("invoices.google_sheets._ensure_sheet")
    def test_manual_header_is_not_overwritten(self, _ensure):

        client, values = fake_client(

            header=["Other header"]

        )

        with self.assertRaises(SheetSyncError):

            _write_invoice(

                client,

                sample_invoice()

            )

        values.batchUpdate.assert_not_called()

    # ==========================================
    # TEST MOVED INVOICE PROTECTION
    # ==========================================

    @patch("invoices.google_sheets._ensure_sheet")
    def test_moved_invoice_is_not_duplicated(self, _ensure):

        invoice = sample_invoice()

        client, values = fake_client(

            header=HEADERS,

            ids=[

                [],

                [str(invoice.pk)]

            ]

        )

        with self.assertRaises(SheetSyncError):

            _write_invoice(

                client,

                invoice

            )

        values.batchUpdate.assert_not_called()