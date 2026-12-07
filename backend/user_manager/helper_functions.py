from .models import *
from .serializers import *


class AuthHelper():
    # get_user_id() was removed: it decoded JWTs with verify=False, i.e. it trusted
    # whatever a client put in the token without checking the signature. It was
    # unused; use user_manager.authentication.IsAuthenticated instead.

    @staticmethod
    def get_user(id, user_type):
        try:
            if user_type == 'student':
                user = Student.objects.get(rollno=id)
            elif user_type == 'staff':
                user = Staff.objects.get(id=id)
            elif user_type == 'admin':
                user = Admin.objects.get(id=id)
            else:
                raise Exception("Invalid User")
        except Exception:
            raise Exception("User not Found")
        return user
