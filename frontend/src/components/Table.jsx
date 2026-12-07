import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { format, addHours, addMinutes } from "date-fns"
import { CalendarIcon, Clock, BookOpen, User, School } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { api } from "../api"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"

const days = [
  { value: "1", label: "Monday" },
  { value: "2", label: "Tuesday" },
  { value: "3", label: "Wednesday" },
  { value: "4", label: "Thursday" },
  { value: "5", label: "Friday" },
  { value: "6", label: "Saturday" },
  { value: "7", label: "Sunday" },
]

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

export const Table = () => {
  const navi = useNavigate()
  const [periods, setPeriods] = useState([])
  const [selectedDay, setSelectedDay] = useState("1")
  const [isLoading, setIsLoading] = useState(true)
  const teacher = JSON.parse(localStorage.getItem("teacher"))
  const jwt = JSON.parse(localStorage.getItem("jwt"))

  useEffect(() => {
    if (!jwt) {
      navi("/")
    }
  }, [jwt, navi])

  useEffect(() => {
    const fetchTimetable = async () => {
      setIsLoading(true)
      try {
        const res = await fetch(`${api}features/timetable/${selectedDay}/`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${jwt}`,
            'Content-Type': 'application/json',
          },
        })

        if (!res.ok) {
          throw new Error(`HTTP error! status: ${res.status}`)
        }

        const data = await res.json()
        console.log(data)
        setPeriods(data.sort((a, b) => {
          const timeA = a.time.split(':').map(Number)
          const timeB = b.time.split(':').map(Number)
          return (timeA[0] - timeB[0]) || (timeA[1] - timeB[1])
        }))
      } catch (error) {
        console.error('There was an error with the request:', error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchTimetable()
  }, [jwt, selectedDay])

  const formatTimeRange = (startTime, durationInHours) => {
    const [startHour, startMinute] = startTime.split(':').map(Number)
    const start = new Date()
    start.setHours(startHour, startMinute, 0)
    const end = addMinutes(addHours(start, Math.floor(durationInHours)), (durationInHours % 1) * 60)

    return `${format(start, 'h:mm a')} - ${format(end, 'h:mm a')}`
  }

  return (
    <Card className="w-full mx-auto overflow-hidden">
      <CardHeader className="bg-gradient-to-r from-blue-500 to-purple-600 text-white">
        <CardTitle className="text-2xl font-bold">Timetable</CardTitle>
        <motion.div 
          className="flex items-center space-x-2"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <CalendarIcon className="h-5 w-5" />
          <Select value={selectedDay} onValueChange={setSelectedDay}>
            <SelectTrigger className="bg-white/10 text-white border-white/20 w-[180px]">
              <SelectValue placeholder="Select a day" />
            </SelectTrigger>
            <SelectContent>
              {days.map((day) => (
                <SelectItem key={day.value} value={day.value}>
                  {day.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </motion.div>
      </CardHeader>
      <CardContent className="p-6">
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
          ) : periods.length === 0 ? (
            <motion.p 
              key="no-classes"
              className="text-center text-muted-foreground py-8"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              No classes scheduled for this day.
            </motion.p>
          ) : (
            <motion.div 
              key="periods"
              className="space-y-4"
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              exit="hidden"
            >
              {periods.map((period, index) => (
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
                            <BookOpen className="h-5 w-5 mr-2 text-blue-500" />
                            {period.subject.title}
                          </h3>
                          <p className="text-sm text-gray-600 dark:text-gray-300 flex items-center">
                            <School className="h-4 w-4 mr-2 text-purple-500" />
                            {period.subject.code}
                          </p>
                          {teacher ? (
                            <p className="text-sm text-gray-600 dark:text-gray-300 flex items-center">
                              <User className="h-4 w-4 mr-2 text-green-500" />
                              Year {period.subject.klass.year} {period.subject.klass.department} {period.subject.klass.section}
                            </p>
                          ) : (
                            <p className="text-sm text-gray-600 dark:text-gray-300 flex items-center">
                              <User className="h-4 w-4 mr-2 text-green-500" />
                              {period.subject.staff}
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-semibold flex items-center justify-end text-gray-800 dark:text-white">
                            <Clock className="h-5 w-5 mr-2 text-blue-500" />
                            {formatTimeRange(period.time, 1.5)}
                          </p>
                          <p className="text-sm text-gray-600 dark:text-gray-300">1.5 hours</p>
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

