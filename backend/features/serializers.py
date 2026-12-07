from rest_framework import serializers
from user_manager.serializers import StaffSerializer, TimetableSubjectSerializer
from .models import *

class TimetableSerializer(serializers.ModelSerializer):
    subject = TimetableSubjectSerializer()
    class Meta:
        model = Timetable
        exclude = ('day', )


class EventSerializer(serializers.ModelSerializer):
    class Meta:
        model = Event
        exclude = ('year', 'department')


class InteractionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Interaction
        exclude = ('subject', 'id')


class ResourceSerializer(serializers.ModelSerializer):
    resource = serializers.SerializerMethodField(read_only=True)

    def get_resource(self, res):
        return res.get_resource_type_display()
    
    class Meta:
        model = Resource
        fields = '__all__'


class ResourceListSerializer(serializers.ModelSerializer):
    resource = serializers.SerializerMethodField()

    def get_resource(self, res):
        return res.get_resource_type_display()

    class Meta:
        model = Resource 
        fields  = ('resource_type', 'resource', 'is_room')


class UsageHistoryMasterSerializer(serializers.ModelSerializer):
    resource = ResourceListSerializer()
    user = StaffSerializer()
    class Meta:
        model = UsageHistory
        fields = '__all__'

class UsageHistorySerializer(serializers.ModelSerializer):
    resource = ResourceListSerializer()

    class Meta:
        model = UsageHistory
        exclude = ('user',)