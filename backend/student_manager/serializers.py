from rest_framework import serializers
from .models import *
from user_manager.serializers import *

class AttendanceSerializer(serializers.ModelSerializer):
    subject = SubjectOnlySerializer()
    class Meta:
        model = Attendance
        exclude = ('student', 'id')


class MarkSerializer(serializers.ModelSerializer):
    student = StudentSerializer()
    class Meta:
        model = Mark
        exclude = ('subject', )


class MaterialSerializer(serializers.ModelSerializer):
    class Meta:
        model = Material
        exclude = ('subject', )
        
    
class HomeworkSerializer(serializers.ModelSerializer):
    subject_id = serializers.PrimaryKeyRelatedField(
        queryset=Subject.objects.all(),
        source='subject',
        write_only=True
    )
    class Meta:
        model = Homework
        exclude = ('subject', )


class HomeworkSubmissionSerializer(serializers.ModelSerializer):
    homework_id = serializers.PrimaryKeyRelatedField(queryset=Homework.objects.all(), source='homework', write_only=True)
    student = StudentSerializer()
    class Meta:
        model = HomeworkSubmission
        exclude = ('homework',)

    def get_fields(self):
        fields = super().get_fields()
        if self.context.get('request').user.user_type == 'student':
            fields.pop('student')
        return fields

    def create(self, validated_data):
        validated_data['student'] = self.context.get('request').user
        return super().create(validated_data)
    

class SubjectImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = SubjectImage 
        exclude = ('subject',)


class DoubtSerializer(serializers.ModelSerializer):
    student = StudentSerializer()
    class Meta:
        model = Doubt 
        exclude = ('subject', 'doubt_type')

class AnswerSerializer(serializers.ModelSerializer):
    student_author = StudentSerializer()
    staff_author = StaffSerializer()
    class Meta:
        model = Answer
        exclude = ('doubt',)