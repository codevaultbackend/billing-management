from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from django.shortcuts import get_object_or_404

from .models import Company
from .serializers import CompanySerializer


# ==========================================
# GET ALL ACTIVE COMPANIES
# ==========================================

class CompanyListView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        companies = Company.objects.filter(
            is_active=True
        ).order_by("name")

        serializer = CompanySerializer(
            companies,
            many=True,
            context={"request": request}
        )

        return Response(
            {
                "success": True,
                "total": len(serializer.data),
                "companies": serializer.data,
            },
            status=status.HTTP_200_OK
        )


# ==========================================
# GET SINGLE COMPANY DETAILS
# ==========================================

class CompanyDetailView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request, company_id):

        company = get_object_or_404(
            Company,
            id=company_id,
            is_active=True
        )

        serializer = CompanySerializer(
            company,
            context={"request": request}
        )

        return Response(
            {
                "success": True,
                "company": serializer.data,
            },
            status=status.HTTP_200_OK
        )