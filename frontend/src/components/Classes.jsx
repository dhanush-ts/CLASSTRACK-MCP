'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import { api } from '@/api'

export const Classes = () => {
  const [classes, setClasses] = useState([])
  const [loading, setLoading] = useState(true)
  const navi = useNavigate()

  useEffect(() => {
    const fetchClasses = async () => {
      const jwt = JSON.parse(localStorage.getItem('jwt'))
      if (!jwt) {
        console.error('No JWT found in localStorage')
        setLoading(false)
        return
      }

      try {
        const response = await fetch(`${api}dashboard/class-stats/classes/`, {
          headers: {
            'Authorization': `Bearer ${jwt}`,
          },
        })

        if (!response.ok) {
          throw new Error('Failed to fetch class data')
        }

        const data = await response.json()
        setClasses(data)
      } catch (error) {
        console.error('Error fetching class data:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchClasses()
  }, [])

  const handleClassClick = (id) => {
    navi(`${id}`)
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="container mx-auto p-4 bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-indigo-950 min-h-screen">
      <h1 className="text-4xl font-bold mb-8 text-center text-gray-800 dark:text-white">Class Statistics</h1>
      <motion.div 
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        {classes.map((classData, index) => (
          <motion.div
            key={classData.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
          >
            <Card className="overflow-hidden hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 bg-white dark:bg-gray-800">
              <CardHeader className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white">
                <CardTitle className="text-2xl font-semibold">{classData.department} - {classData.section}</CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <p className="text-lg mb-4 text-gray-700 dark:text-gray-300">Year: {classData.year}</p>
                <Button 
                  onClick={() => handleClassClick(classData.id)}
                  className="w-full bg-indigo-500 hover:bg-indigo-600 text-white transition-colors duration-300"
                >
                  View Details
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </motion.div>
    </div>
  )
}

