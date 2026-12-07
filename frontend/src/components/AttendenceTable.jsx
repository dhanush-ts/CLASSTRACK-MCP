import React, { useState } from 'react'
import { format } from 'date-fns'
import { CalendarIcon, Loader2, CheckCircle, XCircle } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { api } from "@/api"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { 
    opacity: 1,
    transition: { 
      staggerChildren: 0.1
    }
  }
}

const itemVariants = {
  hidden: { y: 20, opacity: 0 },
  visible: { 
    y: 0, 
    opacity: 1,
    transition: { 
      type: "spring",
      stiffness: 100
    }
  }
}

export const AttendanceTable = () => {
  const [date, setDate] = useState('')
  const [attendanceData, setAttendanceData] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  const handleDateChange = (event) => {
    setDate(event.target.value)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!date) {
      setError('Please select a date.')
      return
    }

    setError('')
    setIsLoading(true)

    const jwtToken = JSON.parse(localStorage.getItem('jwt'))

    try {
      const response = await fetch(`${api}student/attendance/${date}/`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${jwtToken}`,
          'Content-Type': 'application/json'
        }
      })

      if (!response.ok) {
        throw new Error('Failed to fetch attendance data')
      }

      const data = await response.json()
      setAttendanceData(data)
    } catch (error) {
      console.error('Error fetching attendance data:', error)
      setError('Failed to fetch attendance data. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="w-full mx-auto overflow-hidden">
      <CardHeader className="bg-gradient-to-r from-blue-500 to-purple-600 text-white">
        <CardTitle className="text-2xl font-bold">Attendance Record</CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <form onSubmit={handleSubmit} className="mb-6">
          <div className="flex flex-col sm:flex-row items-end space-y-4 sm:space-y-0 sm:space-x-4">
            <div className="w-full sm:w-2/3">
              <Label htmlFor="date" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Select Date
              </Label>
              <div className="relative">
                <Input
                  type="date"
                  id="date"
                  value={date}
                  onChange={handleDateChange}
                  className="pl-10"
                />
                <CalendarIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              </div>
            </div>
            <Button
              type="submit"
              disabled={isLoading}
              className="w-full sm:w-auto bg-blue-500 hover:bg-blue-600 text-white transition-colors duration-300"
            >
              {isLoading ? (
                <>
                  <Loader2 className="animate-spin inline-block mr-2" size={20} />
                  Loading...
                </>
              ) : (
                'Fetch Attendance'
              )}
            </Button>
          </div>
          <AnimatePresence>
            {error && (
              <motion.p
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="mt-2 text-sm text-red-600 dark:text-red-400"
              >
                {error}
              </motion.p>
            )}
          </AnimatePresence>
        </form>

        <AnimatePresence mode="wait">
          {isLoading ? (
            <motion.div 
              key="loading"
              className="space-y-4"
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              exit="hidden"
            >
              {[...Array(5)].map((_, index) => (
                <motion.div key={index} variants={itemVariants}>
                  <Skeleton className="h-24 w-full rounded-lg" />
                </motion.div>
              ))}
            </motion.div>
          ) : attendanceData.length === 0 ? (
            <motion.p 
              key="no-data"
              className="text-center text-muted-foreground py-8"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              No attendance data available for the selected date.
            </motion.p>
          ) : (
            <motion.div 
              key="attendance-data"
              className="space-y-4"
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              exit="hidden"
            >
              {attendanceData.map((entry, index) => (
                <motion.div key={index} variants={itemVariants}>
                  <Card className="overflow-hidden">
                    <CardContent className="p-0">
                      <motion.div 
                        className="flex justify-between items-center p-4 bg-gradient-to-r from-gray-50 to-white dark:from-gray-800 dark:to-gray-700"
                        whileHover={{ scale: 1.02 }}
                        transition={{ type: "spring", stiffness: 300 }}
                      >
                        <div className="space-y-1">
                          <h3 className="text-lg font-semibold flex items-center text-gray-800 dark:text-white">
                            <CalendarIcon className="h-5 w-5 mr-2 text-blue-500" />
                            {entry.subject.title}
                          </h3>
                          <p className="text-sm text-gray-600 dark:text-gray-300 flex items-center">
                            <CalendarIcon className="h-4 w-4 mr-2 text-purple-500" />
                            {entry.subject.code}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className={`text-lg font-semibold flex items-center justify-end ${
                            entry.status === 0
                              ? 'text-red-500 dark:text-red-400'
                              : 'text-green-500 dark:text-green-400'
                          }`}>
                            {entry.status === 0 ? (
                              <>
                                <XCircle className="h-5 w-5 mr-2" />
                                Absent
                              </>
                            ) : (
                              <>
                                <CheckCircle className="h-5 w-5 mr-2" />
                                Present
                              </>
                            )}
                          </p>
                        </div>
                      </motion.div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  )
}

