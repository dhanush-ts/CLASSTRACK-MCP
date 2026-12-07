'use client'

import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { format, parseISO, isAfter } from 'date-fns'
import { CalendarIcon, Loader2, ClockIcon, CheckCircleIcon, XCircleIcon } from 'lucide-react'
import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'
import { api } from '@/api'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

const timeSlots = Array.from({ length: 10 }, (_, i) => {
  const hour = (i + 8).toString().padStart(2, '0')
  return [`${hour}:00`, `${hour}:30`]
}).flat().slice(0, -1) // Remove 17:30 as it's past 5 PM

export const Resource = () => {
  const [resources, setResources] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedResource, setSelectedResource] = useState(null)
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [isBooking, setIsBooking] = useState(false)
  const [bookingStatus, setBookingStatus] = useState('idle')
  const [showHistory, setShowHistory] = useState(false)
  const [resourceUsage, setResourceUsage] = useState([])
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetchResources()
  }, [])

  const fetchResources = async () => {
    try {
      const response = await fetch(`${api}features/resource`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${JSON.parse(localStorage.getItem('jwt') || '{}')}`
        }
      })
      if (!response.ok) {
        throw new Error('Failed to fetch resources')
      }
      const data = await response.json()
      setResources(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error('Error fetching resources:', error)
      setResources([])
    } finally {
      setLoading(false)
    }
  }

  const handleBook = async () => {
    if (!selectedResource || !selectedDate || !startTime || !endTime) return

    const startHour = parseInt(startTime.split(':')[0])
    const endHour = parseInt(endTime.split(':')[0])
    const endMinute = parseInt(endTime.split(':')[1])

    if (startHour < 8 || (endHour > 17 || (endHour === 17 && endMinute > 0))) {
      setBookingStatus('error')
      return
    }

    setIsBooking(true)
    try {
      const formattedDate = format(selectedDate, 'yyyy-MM-dd')
      const response = await fetch(`${api}features/resource/`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${JSON.parse(localStorage.getItem('jwt') || '{}')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          resource_type: selectedResource.resource_type,
          start_time: `${formattedDate} ${startTime}:00`,
          end_time: `${formattedDate} ${endTime}:00`,
        }),
      })
      if (!response.ok) {
        throw new Error('Booking failed')
      }
      setBookingStatus('success')
    } catch (error) {
      console.error('Error booking resource:', error)
      setBookingStatus('error')
    } finally {
      setIsBooking(false)
    }
  }

  const handleDateChange = (date) => {
    setSelectedDate(date)
  }

  const fetchResourceUsage = async () => {
    setLoading(true)
    try {
      const response = await fetch(`${api}features/resource-usage/`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${JSON.parse(localStorage.getItem('jwt') || '{}')}`
        }
      })
      if (!response.ok) {
        throw new Error('Failed to fetch resource usage')
      }
      const data = await response.json()
      setResourceUsage(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error('Error fetching resource usage:', error)
      setResourceUsage([])
    } finally {
      setLoading(false)
    }
  }

  const handleSubmitUsage = async (id) => {
    setSubmitting(true)
    try {
      const response = await fetch(`${api}features/resource-usage/${id}/`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${JSON.parse(localStorage.getItem('jwt') || '{}')}`,
        },
      })
      if (!response.ok) {
        throw new Error('Failed to submit usage')
      }
      await fetchResourceUsage() // Refresh the usage data
    } catch (error) {
      console.error('Error submitting usage:', error)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
      </div>
    )
  }

  return (
    <div className="container mx-auto p-4">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-blue-700">Available Resources</h1>
        <Button onClick={() => {
          setShowHistory(!showHistory)
          if (!showHistory) {
            fetchResourceUsage()
          }
        }}>
          {showHistory ? 'Show Resources' : 'Show History'}
        </Button>
      </div>

      {showHistory ? (
        <div className="bg-white shadow-md rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Resource</TableHead>
                <TableHead>Booking Date</TableHead>
                <TableHead>Start Time</TableHead>
                <TableHead>End Time</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {resourceUsage.map((usage) => (
                <TableRow key={usage.id} className={usage.submitted ? 'bg-green-50' : ''}>
                  <TableCell>{usage.resource.name}</TableCell>
                  <TableCell>{format(parseISO(usage.booking_date), 'MMM dd, yyyy')}</TableCell>
                  <TableCell>{format(parseISO(usage.usage_start_time), 'hh:mm a')}</TableCell>
                  <TableCell>{format(parseISO(usage.usage_end_time), 'hh:mm a')}</TableCell>
                  <TableCell>
                    {usage.submitted ? (
                      <span className="flex items-center text-green-600">
                        <CheckCircleIcon className="w-4 h-4 mr-1" /> Submitted
                      </span>
                    ) : (
                      <span className="flex items-center text-red-600">
                        <XCircleIcon className="w-4 h-4 mr-1" /> Not Submitted
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    {usage.submitted ? (
                      <span className="flex items-center text-green-600">
                        <CheckCircleIcon className="w-4 h-4 mr-1" /> Submitted
                      </span>
                    ) : (
                      !usage.resource.is_room && (
                        <Button
                          size="sm"
                          onClick={() => handleSubmitUsage(usage.id)}
                          disabled={submitting || !isAfter(new Date(), parseISO(usage.usage_end_time))}
                        >
                          {submitting ? 'Submitting...' : 'Submit'}
                        </Button>
                      )
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        resources.length === 0 ? (
          <p className="text-center text-gray-600">No resources available at the moment.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <AnimatePresence>
              {resources.map((resource, index) => (
                <motion.div
                  key={resource.resource_type}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                >
                  <Card className="overflow-hidden border-blue-200 hover:shadow-lg transition-all duration-300 group">
                    <CardHeader className="bg-gradient-to-r from-blue-500 to-blue-600 group-hover:from-blue-600 group-hover:to-blue-700 transition-all duration-300">
                      <CardTitle className="text-white">{resource.resource}</CardTitle>
                    </CardHeader>
                    <CardContent className="pt-4">
                      {/* <p className="text-gray-600">{resource.resource}</p> */}
                      <div className="mt-4 flex items-center text-blue-600">
                        <CalendarIcon className="mr-2 h-5 w-5" />
                        <span>Available for booking</span>
                      </div>
                    </CardContent>
                    <CardFooter>
                      <Button 
                        className="w-full bg-blue-600 hover:bg-blue-700 text-white transition-colors duration-300"
                        onClick={() => setSelectedResource(resource)}
                      >
                        Book Now
                      </Button>
                    </CardFooter>
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )
      )}

      <Dialog open={!!selectedResource} onOpenChange={() => {
        setSelectedResource(null)
        setBookingStatus('idle')
        setStartTime('')
        setEndTime('')
      }}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Book {selectedResource?.name}</DialogTitle>
            <DialogDescription>
              Select a date and time slot for booking this resource. Bookings are available from 8 AM to 5 PM.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <label className="text-sm font-medium">Date</label>
              <DatePicker
                selected={selectedDate}
                onChange={handleDateChange}
                dateFormat="MMMM d, yyyy"
                minDate={new Date()}
                className="w-full p-2 border rounded-md"
              />
            </div>
            <div className="grid gap-2">
              <label className="text-sm font-medium">Start Time</label>
              <Select onValueChange={setStartTime} value={startTime}>
                <SelectTrigger>
                  <SelectValue placeholder="Select start time" />
                </SelectTrigger>
                <SelectContent>
                  {timeSlots.map((time) => (
                    <SelectItem key={time} value={time}>
                      {time}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <label className="text-sm font-medium">End Time</label>
              <Select onValueChange={setEndTime} value={endTime}>
                <SelectTrigger>
                  <SelectValue placeholder="Select end time" />
                </SelectTrigger>
                <SelectContent>
                  {timeSlots.map((time) => (
                    <SelectItem key={time} value={time}>
                      {time}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleBook} disabled={isBooking || !selectedDate || !startTime || !endTime}>
              {isBooking ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Booking...
                </>
              ) : (
                'Confirm Booking'
              )}
            </Button>
          </DialogFooter>
          {bookingStatus === 'success' && (
            <div className="mt-4 p-4 bg-green-100 text-green-700 rounded-md">
              Resource booked successfully!
            </div>
          )}
          {bookingStatus === 'error' && (
            <div className="mt-4 p-4 bg-red-100 text-red-700 rounded-md">
              {startTime && endTime && parseInt(startTime.split(':')[0]) < 8 || parseInt(endTime.split(':')[0]) > 17 || (parseInt(endTime.split(':')[0]) === 17 && parseInt(endTime.split(':')[1]) > 0)
                ? 'Booking times must be between 8 AM to 5 PM.'
                : 'An error occurred while booking. Please try again.'}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}