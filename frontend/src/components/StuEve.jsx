import React, { useEffect, useState } from "react"
import { format } from "date-fns"
import { CalendarIcon, Loader2 } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { api } from "../api"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { ScrollArea } from "@/components/ui/scroll-area"

export const StuEve = () => {
  const [events, setEvents] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const id = JSON.parse(localStorage.getItem("jwt") || '""')

  useEffect(() => {
    const fetchEvents = async () => {
      setIsLoading(true)
      try {
        const res = await fetch(`${api}features/events/`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${id}`,
            'Content-Type': 'application/json',
          },
        })

        if (!res.ok) {
          throw new Error(`HTTP error! status: ${res.status}`)
        }

        const data = await res.json()
        setEvents(data.sort((a, b) => new Date(a.date) - new Date(b.date)))
      } catch (error) {
        console.error('There was an error with the request:', error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchEvents()
  }, [id])

  const formatDate = (dateString) => {
    return format(new Date(dateString), "PPP")
  }

  if (isLoading) {
    return (
      <div className="space-y-8 p-4">
        {[...Array(3)].map((_, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
            className="flex"
          >
            <div className="mr-4 flex flex-col items-center">
              <Skeleton className="h-10 w-10 rounded-full" />
              <Skeleton className="h-24 w-1 mt-2" />
            </div>
            <Card className="w-full">
              <CardHeader>
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-6 w-2/3" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-20 w-full" />
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    )
  }

  if (events.length === 0) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-40">
          <p className="text-muted-foreground">No events found.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <ScrollArea className="h-[calc(100vh-2rem)] pr-4">
      <div className="space-y-8 p-4">
        <AnimatePresence>
          {events.map((event, index) => (
            <motion.div
              key={event.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              className="flex"
            >
              <div className="mr-4 flex flex-col items-center">
                <motion.div
                  whileHover={{ scale: 1.1 }}
                  className="bg-gradient-to-r from-blue-600 to-blue-800 text-primary-foreground rounded-full p-2 shadow-lg"
                >
                  <CalendarIcon className="h-6 w-6" />
                </motion.div>
                {index !== events.length - 1 && (
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: '100%' }}
                    className="w-0.5 bg-gradient-to-b from-blue-600 to-blue-800 mt-2"
                  />
                )}
              </div>
              <Card className="w-full transition-all duration-300 hover:shadow-lg bg-gradient-to-br from-white to-gray-50 dark:from-gray-800 dark:to-gray-900">
                <CardHeader>
                  <CardDescription className="text-sm font-medium text-blue-600 dark:text-blue-400">
                    {formatDate(event.date)}
                  </CardDescription>
                  <CardTitle className="text-xl text-gray-800 dark:text-gray-100">{event.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-gray-600 dark:text-gray-300">{event.description}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ScrollArea>
  )
}

