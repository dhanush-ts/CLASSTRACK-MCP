from rest_framework import generics, status, exceptions
from rest_framework.views import APIView
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils.crypto import get_random_string
from .throttles import LoginRateThrottle, PasswordChangeRateThrottle
from rest_framework.response import Response
from .helper_functions import AuthHelper
from .serializers import *
from .models import *
from .authentication import *

# A real hash of a random string: checking a password against it takes the same
# time as checking a real user's, so response timing doesn't reveal which ids exist.
_DUMMY_HASH = make_password(get_random_string(32))


class LoginAPIView(APIView):
    # Brute-force protection: 10 attempts / minute per IP+account (LOGIN_RATE_LIMIT).
    throttle_classes = [LoginRateThrottle]

    def post(self, request):
        user_id = request.data.get('id')
        user_type = request.data.get('user_type')
        password = request.data.get('password') or ''
        try:
            user = AuthHelper.get_user(user_id, user_type)
        except Exception:
            user = None
        # Same answer for "no such user" and "wrong password" (was 404 vs 400),
        # so attackers can't enumerate valid ids/roll numbers.
        if user is None:
            check_password(password, _DUMMY_HASH)
            return Response({'detail': 'Invalid Credentials'}, status=status.HTTP_400_BAD_REQUEST)
        if not check_password(password, user.password):
            return Response({'detail': 'Invalid Credentials'}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"token": generate_token(user)}, status=status.HTTP_200_OK)


class ChangePasswordAPIView(APIView):
    """POST {old_password, new_password}. Every account starts with the same
    default password, so users need a way to change it."""

    authentication_classes = [IsAuthenticated]
    throttle_classes = [PasswordChangeRateThrottle]

    def post(self, request):
        user = request.user
        old = request.data.get('old_password') or ''
        new = request.data.get('new_password') or ''
        if not check_password(old, user.password):
            return Response({'detail': 'Current password is wrong'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            validate_password(new)  # Django's validators from AUTH_PASSWORD_VALIDATORS
        except DjangoValidationError as e:
            return Response({'detail': ' '.join(e.messages)}, status=status.HTTP_400_BAD_REQUEST)
        if new == old:
            return Response({'detail': 'New password must be different'}, status=status.HTTP_400_BAD_REQUEST)
        user.password = new  # model.save() hashes it
        user.save()
        return Response({'detail': 'Password changed'}, status=status.HTTP_200_OK)


class ProfileAPIView(generics.RetrieveUpdateAPIView):
    authentication_classes = [IsAuthenticated]

    def get_object(self):
        return self.request.user

    def get_serializer_class(self):
        type = self.request.user.user_type
        if type == 'admin':
            return AdminSerializer
        elif type == 'staff':
            return StaffSerializer
        return StudentMasterSerializer



class SubjectAPIView(generics.ListAPIView):  # POST removed: it could only crash (500)
    authentication_classes = [IsAuthenticated]
    permission_classes = [IsStaffOrStudentOnly]
    serializer_class = SubjectSerializer
    
    def list(self, request, *args, **kwargs):
        try:
            user = self.request.user
            if user.user_type == "staff":
                queryset =  Subject.objects.filter(staff=user)
                serializer = SubjectSerializer(queryset, context=self.get_serializer_context(), many=True)
                return Response(serializer.data, status=status.HTTP_200_OK)
            else:
                queryset =  Subject.objects.filter(klass=user.klass)
                serializer = SubjectSerializer(queryset, context=self.get_serializer_context(), many=True)
                return Response(serializer.data, status=status.HTTP_200_OK)
        except Exception as e:
            print(e)
            return Response({'detail' : 'Invalid Request'}, status=status.HTTP_400_BAD_REQUEST)
    


    # def create(self, request, *args, **kwargs):
    #     try:
    #         import random
    #         from datetime import datetime, timedelta
    #         from django.utils import timezone
    #         from features.models import Interaction, Timetable

    #         # Fetch timetable entries for the current day
    #         today = timezone.now().date()
    #         timetables = Timetable.objects.filter(day=2)  # day = 1 (Monday) to 7 (Sunday)
    #         created_interactions = set()

    #         # Generate mock interaction data
    #         for timetable in timetables:
    #             # Calculate the interaction time to be 5 minutes before the scheduled period
    #             period_start_time = datetime.combine(today, timetable.time)
    #             interaction_time = period_start_time - timedelta(minutes=5)

    #             unique_key = (timetable.subject.id, interaction_time.date())
    #             if unique_key not in created_interactions:
    #                 Interaction.objects.create(
    #                     created_at=interaction_time,
    #                     subject=timetable.subject,
    #                     rating=random.randint(20,100)  # Assuming rating is between 1 and 5
    #                 )
    #                 created_interactions.add(unique_key)

                
    #             # Create a new interaction entry
    #             Interaction.objects.create(
    #                 created_at=interaction_time,
    #                 subject=timetable.subject,
    #                 rating=random.randint(20, 100)  # Assuming rating is between 1 and 5
    #             )

    #         print("Mock interaction data generated successfully.")

    #         return Response()

    #     except Exception as e:
    #         print(e)
    #         return Response()