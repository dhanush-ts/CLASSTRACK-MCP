from rest_framework import serializers
from user_manager.serializers import KlassSerializer, StaffSerializer, SubjectSerializer
from student_manager.models import *

class TopRatingSerializer(serializers.ModelSerializer):
    klass = KlassSerializer()
    staff = StaffSerializer()
    avg_rating = serializers.FloatField(read_only=True)
    
    class Meta:
        model = Subject
        exclude = ('id',)

class TopInteractionSerializer(serializers.ModelSerializer):
    klass = KlassSerializer()
    staff = StaffSerializer()
    avg_interaction = serializers.IntegerField(read_only=True)
    
    class Meta:
        model = Subject
        exclude = ('id',)

class SearchQuerySerializer(serializers.Serializer):
    rollno = serializers.CharField(required=False, allow_blank=True)
    name = serializers.CharField(required=False, allow_blank=True)
    klass = serializers.IntegerField(required=False, allow_null=True)

class StaffSearchQuerySerializer(serializers.Serializer):
    id = serializers.CharField(required=False, allow_null=True)
    name = serializers.CharField(required=False, allow_blank=True)
