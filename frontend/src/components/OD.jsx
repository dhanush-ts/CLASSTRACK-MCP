'use client'

import React, { useState } from 'react'
import { useForm } from 'react-hook-form'
import { CalendarIcon, Loader2, UserCheck } from 'lucide-react'
import { format } from 'date-fns'
import { motion } from 'framer-motion'
import { api } from '@/api'
import { toast, ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import { useParams } from 'react-router-dom'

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

export const OD = ({ jwt }) => {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const sid = useParams().id;

  const form = useForm({
    defaultValues: {
      rollno: '',
      date: new Date(),
    },
  })

  const onSubmit = async (values) => {
    setIsSubmitting(true)
    try {
      const response = await fetch(`${api}student/attendance/OD/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${JSON.parse(localStorage.getItem('jwt'))}`
        },
        body: JSON.stringify({
          subject: parseInt(sid),
          date: format(values.date, 'yyyy-MM-dd'),
          rollno: parseInt(values.rollno)
        })
      })

      if (!response.ok) {
        console.log({
          subject: parseInt(sid),
          date: format(values.date, 'yyyy-MM-dd'),
          rollno: parseInt(values.rollno)
        })
        throw new Error('Failed to mark OD')
      }

      const data = await response.json()
      console.log('OD marked successfully:', data)
      toast.success('OD marked successfully')
      form.reset()
    } catch (error) {
      console.error('Error marking OD:', error)
      toast.error('Failed to mark OD. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card className="w-full mx-auto overflow-hidden">
      <CardHeader className="bg-gradient-to-r from-blue-500 to-purple-600 text-white">
        <CardTitle className="text-2xl font-bold">Mark OD for Students</CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
            >
              <motion.div variants={itemVariants}>
                <FormField
                  control={form.control}
                  name="rollno"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center">
                        <UserCheck className="h-4 w-4 mr-2 text-blue-500" />
                        Roll Number
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="Enter roll number" {...field} className="bg-gray-50 dark:bg-gray-800" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </motion.div>

              <motion.div className='mt-6' variants={itemVariants}>
                <FormField
                  control={form.control}
                  name="date"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="flex items-center">
                        <CalendarIcon className="h-4 w-4 mr-2 text-purple-500" />
                        Date
                      </FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant={"outline"}
                              className={`w-full pl-3 text-left font-normal bg-gray-50 dark:bg-gray-800 ${!field.value && "text-muted-foreground"}`}
                            >
                              {field.value ? (
                                format(field.value, "PPP")
                              ) : (
                                <span>Pick a date</span>
                              )}
                              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={field.value}
                            onSelect={field.onChange}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </motion.div>

              <motion.div className='mt-6' variants={itemVariants}>
                <Button 
                  type="submit" 
                  className="w-full bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Marking OD...
                    </>
                  ) : (
                    "Mark OD"
                  )}
                </Button>
              </motion.div>
            </motion.div>
          </form>
        </Form>
      </CardContent>
      <ToastContainer position="bottom-right" />
    </Card>
  )
}