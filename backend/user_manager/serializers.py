from ast import Return
from rest_framework import serializers
from .models import *

class KlassSerializer(serializers.ModelSerializer):
    class Meta:
        model = Klass
        fields = '__all__'


class StudentMasterSerializer(serializers.ModelSerializer):
    klass = KlassSerializer(read_only=True)
    category = serializers.SerializerMethodField()

    def get_category(self, student):
        return student.get_category_display()

    def to_representation(self, instance):
        representation = super().to_representation(instance)
        representation.pop('fcm_token', None)
        return representation
    
    class Meta:
        model = Student
        exclude = ('password', 'id')
        # A student may update their profile photo / FCM token, but not their own
        # roll number, class or learner category (was writable via PATCH /profile/).
        read_only_fields = ('rollno', 'name', 'klass', 'category')


class StudentSerializer(serializers.ModelSerializer):
    def to_representation(self, instance):
        representation = super().to_representation(instance)
        representation.pop('fcm_token')
        return representation
    class Meta:
        model = Student
        exclude = ('password', 'id', 'klass')


class StaffSerializer(serializers.ModelSerializer):
    
    def to_representation(self, instance):
        representation = super().to_representation(instance)
        representation.pop('fcm_token')
        return representation
    
    class Meta:
        model = Staff
        exclude = ('password',)
        # `id` is the primary key: changing it via PATCH /profile/ silently created
        # a second staff row. Names are managed by admins.
        read_only_fields = ('id', 'name')



class AdminSerializer(serializers.ModelSerializer):
    
    def to_representation(self, instance):
        representation = super().to_representation(instance)
        representation.pop('fcm_token')
        return representation

    class Meta:
        model = Admin
        exclude = ('password',)
        read_only_fields = ('id',)


class SubjectSerializer(serializers.ModelSerializer):
    klass = KlassSerializer(read_only=True)
    staff = StaffSerializer()
    category = serializers.SerializerMethodField()

    class Meta:
        model = Subject
        fields = '__all__'
    
    def get_category(self, subject):
        try:
            user = self.context['request'].user
            response = {}
            if user.user_type == "staff":
                queryset = Student.objects.filter(klass=subject.klass)
                response['total'] =  queryset.count()
                response['common'] =  queryset.filter(category=0).count()
                response['weak_learner'] =  queryset.filter(category=1).count()
                response['average'] =  queryset.filter(category=2).count()
                response['good'] =  queryset.filter(category=3).count()
                response['topper'] =  queryset.filter(category=4).count()
            return response
        except Exception as e:
            print(e)
            return {}


class TimetableSubjectSerializer(serializers.ModelSerializer):
    klass = KlassSerializer(read_only=True)
    class Meta:
        model = Subject 
        fields = '__all__'

class SubjectOnlySerializer(serializers.ModelSerializer):
    class Meta:
        model = Subject
        exclude = ('staff', 'id', 'klass')