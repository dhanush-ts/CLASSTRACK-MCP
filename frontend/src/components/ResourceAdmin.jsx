'use client'

import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Loader2, History, PenToolIcon as Tool, Search, Clock, Calendar, CheckCircle, XCircle, Zap, Plus } from 'lucide-react'
import { api } from '@/api'
import { format, parseISO } from 'date-fns'
import { Progress } from "@/components/ui/progress"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const resourceTypes = {
  "1": "Projector",
  "2": "Smart Board",
  "3": "Computer",
  "4": "Microphone",
  "5": "Classroom Speaker",
  "6": "Seminar Hall",
  "7": "Projector Classroom"
}

export const ResourceAdmin = () => {
  const [resources, setResources] = useState([])
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [showServiceOnly, setShowServiceOnly] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [token, setToken] = useState('')
  const [isAddingResource, setIsAddingResource] = useState(false)
  const [newResource, setNewResource] = useState({
    is_room: false,
    resource_type: '',
    max_usage_time_hours: '',
    name: ''
  })

  useEffect(() => {
    const storedToken = localStorage.getItem('jwt')
    if (storedToken) {
      setToken(JSON.parse(storedToken))
    }
  }, [])

  useEffect(() => {
    if (token) {
      fetchResources()
      fetchHistory()
    }
  }, [token])

  const fetchResources = async () => {
    try {
      const response = await fetch(`${api}features/resource/`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      })
      if (!response.ok) throw new Error('Failed to fetch resources')
      const data = await response.json()
      setResources(data)
    } catch (error) {
      console.error('Error fetching resources:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchHistory = async () => {
    try {
      const response = await fetch(`${api}features/resource-usage/`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      })
      if (!response.ok) throw new Error('Failed to fetch history')
      const data = await response.json()
      setHistory(data)
    } catch (error) {
      console.error('Error fetching history:', error)
    }
  }

  const markServiceDone = async (id) => {
    try {
      const response = await fetch(`${api}features/resource/${id}/`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ needs_service: false }),
      })
      if (!response.ok) throw new Error('Failed to mark service as done')
      await fetchResources()
    } catch (error) {
      console.error('Error marking service done:', error)
    }
  }

  const addResource = async () => {
    try {
      const response = await fetch(`${api}features/resource-creation/`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...newResource,
          resource_type: parseInt(newResource.resource_type),
          max_usage_time_hours: parseInt(newResource.max_usage_time_hours)
        }),
      })
      if (!response.ok) throw new Error('Failed to add resource')
      await fetchResources()
      setIsAddingResource(false)
      setNewResource({
        is_room: false,
        resource_type: '',
        max_usage_time_hours: '',
        name: ''
      })
    } catch (error) {
      console.error('Error adding resource:', error)
    }
  }

  const filteredResources = showServiceOnly
    ? resources.filter(resource => resource.needs_service)
    : resources

  const filteredHistory = history.filter(item =>
    item.user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.user.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.resource.resource.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const toggleView = () => {
    setShowHistory(!showHistory)
  }

  const calculateUsagePercentage = (used, total) => {
    const [hours, minutes] = used.split(':').map(Number)
    const usedHours = hours + minutes / 60
    return (usedHours / total) * 100
  }

  const getRemainingTime = (used, total) => {
    const [hours, minutes] = used.split(':').map(Number)
    const usedHours = hours + minutes / 60
    const remaining = total - usedHours
    return remaining.toFixed(1)
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="container mx-auto p-4 min-h-screen">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-blue-800 dark:text-blue-600">{showHistory ? 'History' : 'Resource Management'}</h1>
        <div className="flex space-x-2">
          <Dialog open={isAddingResource} onOpenChange={setIsAddingResource}>
            <DialogTrigger asChild>
              <Button className="bg-green-600 hover:bg-green-700 transition-colors">
                <Plus className="mr-2 h-4 w-4" /> Add Resource
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Resource</DialogTitle>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="name" className="text-right">
                    Name
                  </Label>
                  <Input
                    id="name"
                    value={newResource.name}
                    onChange={(e) => setNewResource({...newResource, name: e.target.value})}
                    className="col-span-3"
                  />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="resource_type" className="text-right">
                    Resource Type
                  </Label>
                  <Select
                    value={newResource.resource_type}
                    onValueChange={(value) => setNewResource({...newResource, resource_type: value})}
                  >
                    <SelectTrigger className="col-span-3">
                      <SelectValue placeholder="Select resource type" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(resourceTypes).map(([key, value]) => (
                        <SelectItem key={key} value={key}>{value}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="max_usage_time" className="text-right">
                    Max Usage Time (hours)
                  </Label>
                  <Input
                    id="max_usage_time"
                    type="number"
                    value={newResource.max_usage_time_hours}
                    onChange={(e) => setNewResource({...newResource, max_usage_time_hours: e.target.value})}
                    className="col-span-3"
                  />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="is_room" className="text-right">
                    Is Room
                  </Label>
                  <Switch
                    id="is_room"
                    checked={newResource.is_room}
                    onCheckedChange={(checked) => setNewResource({...newResource, is_room: checked})}
                  />
                </div>
              </div>
              <Button onClick={addResource}>Add Resource</Button>
            </DialogContent>
          </Dialog>
          <Button onClick={toggleView} className="dark:text-slate-50 bg-blue-600 hover:bg-blue-700 transition-colors">
            {showHistory ? (
              <>
                <Tool className="mr-2 h-4 w-4 dark:text-slate-50" /> Show Resources
              </>
            ) : (
              <>
                <History className="mr-2 h-4 w-4 dark:text-slate-50" /> Show History
              </>
            )}
          </Button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {!showHistory ? (
          <motion.div
            key="resources"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div className="flex items-center space-x-2 mb-4">
              <Switch
                id="show-service"
                checked={showServiceOnly}
                onCheckedChange={setShowServiceOnly}
              />
              <Label htmlFor="show-service">Show resources needing service</Label>
            </div>

            {filteredResources.length === 0 ? (
              <p className="text-center text-gray-600">No resources available.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <AnimatePresence>
                  {filteredResources.map((resource) => (
                    <motion.div
                      key={resource.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -20 }}
                      transition={{ duration: 0.3 }}
                    >
                      <Card className="overflow-hidden shadow-lg hover:shadow-xl transition-shadow duration-300">
                        <CardHeader className="bg-gradient-to-r from-blue-500 to-blue-600 p-4">
                          <CardTitle className="text-white text-xl font-semibold flex items-center justify-between">
                            {resource.name}
                            <Badge className="bg-blue-700 text-white px-2 hover:bg-blue-800 py-1 text-xs font-medium rounded-full">
                              {resource.resource}
                            </Badge>
                          </CardTitle>
                          <p className="text-blue-100 text-sm mt-1">
                            {resource.is_room ? 'Room' : 'Equipment'}
                          </p>
                        </CardHeader>
                        <CardContent className="p-4 space-y-4">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-600 dark:text-slate-300 flex items-center">
                              <Calendar className="mr-2 h-4 w-4" />
                              Purchased
                            </span>
                            <span className="font-medium">
                              {resource.purchased_date
                                ? format(parseISO(resource.purchased_date), 'MMM d, yyyy')
                                : 'N/A'}
                            </span>
                          </div>
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-gray-600 flex items-center dark:text-slate-300">
                                <Clock className="mr-2 h-4 w-4" />
                                Usage
                              </span>
                              <span className="font-medium">
                                {resource.cumulative_usage_time} / {resource.max_usage_time_hours} hours
                              </span>
                            </div>
                            <Progress 
                              value={calculateUsagePercentage(resource.cumulative_usage_time, resource.max_usage_time_hours)} 
                              className="h-2"
                            />
                            <p className="text-right text-xs text-gray-500 dark:text-slate-400">
                              {getRemainingTime(resource.cumulative_usage_time, resource.max_usage_time_hours)} hours left
                            </p>
                          </div>
                          {resource.needs_service && (
                            <div className="flex items-center justify-center">
                              <Badge className="bg-yellow-500 hover:bg-yellow-400 text-white px-3 py-1 text-sm font-medium rounded-full flex items-center">
                                <Zap className="mr-1 h-4 w-4" />
                                Needs Service
                              </Badge>
                            </div>
                          )}
                        </CardContent>
                        <CardFooter className="bg-gray-50 p-4 dark:bg-gray-900">
                          {resource.needs_service && (
                            <Button 
                              onClick={() => markServiceDone(resource.id)}
                              className="w-full bg-blue-600 hover:bg-blue-700 transition-colors text-white font-medium py-2 px-4 rounded"
                            >
                              <Tool className="mr-2 h-4 w-4" /> Mark Service Done
                            </Button>
                          )}
                        </CardFooter>
                      </Card>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="history"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div className="flex items-center space-x-2 mb-4">
              <Search className="text-gray-400" />
              <Input
                placeholder="Search by staff name, ID, or resource type..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="flex-grow"
              />
            </div>
            {filteredHistory.length === 0 ? (
              <p className="text-center text-gray-600">No history available.</p>
            ) : (
              <div className="rounded-lg shadow-md border overflow-hidden">
                <Table>
                  <TableHeader className="bg-gray-200">
                    <TableRow>
                      <TableHead className="font-semibold dark:text-gray-800">Resource</TableHead>
                      <TableHead className="font-semibold dark:text-gray-800">Staff</TableHead>
                      <TableHead className="font-semibold dark:text-gray-800">Booking Date</TableHead>
                      <TableHead className="font-semibold dark:text-gray-800">Start Time</TableHead>
                      <TableHead className="font-semibold dark:text-gray-800">End Time</TableHead>
                      <TableHead className="font-semibold dark:text-gray-800">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="dark:text-gray-700">
                    {filteredHistory.map((item) => (
                      <TableRow key={item.id} className="hover:bg-gray-50 bg-white">
                        <TableCell className="font-medium">{item.resource.resource}</TableCell>
                        <TableCell>{item.user.name} <span className="text-gray-500 text-sm">({item.user.id})</span></TableCell>
                        <TableCell>{format(parseISO(item.booking_date), 'MMM d, yyyy')}</TableCell>
                        <TableCell>{format(parseISO(item.usage_start_time), 'h:mm a')}</TableCell>
                        <TableCell>{format(parseISO(item.usage_end_time), 'h:mm a')}</TableCell>
                        <TableCell>
                          {item.submitted ? (
                            <span className="flex items-center text-green-600 font-medium">
                              <CheckCircle className="mr-2 h-4 w-4" /> Submitted
                            </span>
                          ) : (
                            <span className="flex items-center text-red-600 font-medium">
                              <XCircle className="mr-2 h-4 w-4" /> Not Submitted
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}