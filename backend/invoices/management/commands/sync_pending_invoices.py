from uuid import UUID

from django.core.management.base import (
    BaseCommand,
    CommandError
)

from django.db.models import F

from companies.models import Company

from invoices.google_sheets import (
    build_client,
    safe_error,
    sync_invoice
)

from invoices.models import Invoice


class Command(BaseCommand):

    help = (
        "Check Google Sheets connectivity and "
        "synchronize pending or failed invoices."
    )

    # ==========================================
    # COMMAND ARGUMENTS
    # ==========================================

    def add_arguments(self, parser):

        parser.add_argument(
            "--limit",
            type=int,
            default=50
        )

        parser.add_argument(
            "--invoice-id",
            type=UUID
        )

        parser.add_argument(
            "--check",
            action="store_true"
        )

    # ==========================================
    # MAIN COMMAND HANDLER
    # ==========================================

    def handle(self, *args, **options):

        limit = options["limit"]

        invoice_id = options["invoice_id"]

        if limit < 1:

            raise CommandError(
                "--limit must be greater than zero."
            )

        if options["check"] and invoice_id:

            raise CommandError(
                "Use --check and --invoice-id separately."
            )

        # ==========================================
        # SYNC SPECIFIC INVOICE
        # ==========================================

        if not options["check"] and invoice_id:

            invoice = Invoice.objects.filter(

                pk=invoice_id

            ).first()

            if invoice is None:

                raise CommandError(
                    "Invoice ID does not exist."
                )

            if (
                invoice.sheet_sync_status
                == Invoice.SheetSyncStatus.SYNCED
            ):

                self.stdout.write(

                    self.style.SUCCESS(
                        "Invoice already synced."
                    )

                )

                return

            Invoice.objects.filter(

                pk=invoice_id,

                sheet_sync_status=(
                    Invoice.SheetSyncStatus.NOT_REQUESTED
                )

            ).update(

                sheet_sync_status=(
                    Invoice.SheetSyncStatus.PENDING
                )

            )

        # ==========================================
        # FETCH PENDING AND FAILED INVOICES
        # ==========================================

        queue = Invoice.objects.filter(

            sheet_sync_status__in=[

                Invoice.SheetSyncStatus.PENDING,

                Invoice.SheetSyncStatus.FAILED,

            ]

        )

        if invoice_id:

            queue = queue.filter(
                pk=invoice_id
            )

        if not options["check"]:

            ids = list(

                queue.order_by(

                    F(
                        "sheet_sync_attempted_at"
                    ).asc(nulls_first=True),

                    "created_at",

                    "pk",

                ).values_list(

                    "pk",

                    flat=True

                )[:limit]

            )

            if not ids:

                self.stdout.write(

                    self.style.SUCCESS(
                        "No pending or failed invoices."
                    )

                )

                return

        # ==========================================
        # INITIALIZE GOOGLE SHEETS CLIENT
        # ==========================================

        try:

            client = build_client()

        except Exception as exc:

            raise CommandError(
                safe_error(exc)
            ) from None

        try:

            # ==========================================
            # CONNECTIVITY CHECK
            # ==========================================

            if options["check"]:

                self.check_spreadsheets(client)

                return

            # ==========================================
            # PROCESS INVOICES
            # ==========================================

            success = 0

            failed = 0

            for pk in ids:

                if sync_invoice(
                    pk,
                    client=client
                ):

                    success += 1

                    self.stdout.write(

                        self.style.SUCCESS(
                            f"{pk}: synced"
                        )

                    )

                else:

                    failed += 1

                    self.stderr.write(

                        f"{pk}: failed; remains retryable"

                    )

            self.stdout.write(

                f"Synced: {success}; Failed: {failed}"

            )

            if failed:

                raise CommandError(

                    "One or more exports remain queued "
                    "for retry."

                )

        finally:

            try:

                client.close()

            except Exception:

                pass

    # ==========================================
    # CHECK ALL COMPANY SPREADSHEETS
    # ==========================================

    def check_spreadsheets(self, client):

        failed = 0

        companies = Company.objects.filter(

            is_active=True

        ).order_by("name")

        for company in companies:

            if not company.google_sheet_id:

                failed += 1

                self.stderr.write(

                    f"{company.name}: spreadsheet ID missing"

                )

                continue

            try:

                client.spreadsheets().get(

                    spreadsheetId=company.google_sheet_id,

                    fields="properties(title)"

                ).execute(num_retries=0)

                self.stdout.write(

                    self.style.SUCCESS(

                        f"{company.name}: spreadsheet reachable"

                    )

                )

            except Exception as exc:

                failed += 1

                self.stderr.write(

                    f"{company.name}: {safe_error(exc)}"

                )

        if failed:

            raise CommandError(

                "Some company spreadsheets are not reachable."

            )

        self.stdout.write(

            self.style.SUCCESS(

                "Read check complete. "
                "A test invoice is required to verify write access."

            )

        )