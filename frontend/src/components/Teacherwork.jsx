"use client"

import React, { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { CalendarIcon, Loader2, BookOpen, ClockIcon, ArrowLeft, FileText, Star, Send } from 'lucide-react'
import { format } from 'date-fns'
import { motion, AnimatePresence } from 'framer-motion'
import { useParams } from 'react-router-dom'

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { api } from '@/api'
import { toast } from 'react-toastify'

const formSchema = z.object({
  title: z.string().min(2, { message: "Title must be at least 2 characters." }),
  description: z.string().min(10, { message: "Description must be at least 10 characters." }),
  dueDate: z.date({ required_error: "Due date is required." }),
})

const reviewSchema = z.object({
  feedback: z.string().min(1, { message: "Feedback is required." }),
  grade: z.number().min(0).max(100, { message: "Grade must be between 0 and 100." }),
})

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

export const Teacherwork = () => {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [message, setMessage] = useState(null)
  const [homeworks, setHomeworks] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedHomework, setSelectedHomework] = useState(null)
  const [submissions, setSubmissions] = useState([])
  const [isLoadingSubmissions, setIsLoadingSubmissions] = useState(false)
  const [isReviewDialogOpen, setIsReviewDialogOpen] = useState(false)
  const [selectedSubmission, setSelectedSubmission] = useState(null)
  const jwt = JSON.parse(localStorage.getItem("jwt") || '""')
  const { id: subject } = useParams()

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      dueDate: undefined,
    },
  })

  const reviewForm = useForm({
    resolver: zodResolver(reviewSchema),
    defaultValues: {
      feedback: "",
      grade: 0,
    },
  })

  const onSubmit = async (values) => {
    setIsSubmitting(true)
    setMessage(null)
    try {
      const response = await fetch(`${api}student/homework/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${jwt}`
        },
        body: JSON.stringify({
          subject_id: subject,
          title: values.title,
          description: values.description,
          due_at: values.dueDate ? format(values.dueDate, "yyyy-MM-dd HH:mm:ss") : undefined
        }),
      })

      if (!response.ok) {
        toast.error("Failed to Homwork");
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const result = await response.json()
      console.log('Homework added successfully:', result)
      toast.success("Homework created successfully!");
      setMessage("Homework has been successfully created.")
      form.reset()
      fetchHomeworks()
    } catch (error) {
      console.error('There was an error with the request:', error)
      setMessage("There was an error creating the homework. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  const fetchHomeworks = async () => {
    setIsLoading(true)
    try {
      const response = await fetch(`${api}student/homework/${subject}/`, {
        headers: {
          'Authorization': `Bearer ${jwt}`
        }
      })
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      const data = await response.json()
      setHomeworks(data)
    } catch (e) {
      console.error("Failed to fetch homeworks:", e)
      setError("Failed to load homeworks. Please try again later.")
    } finally {
      setIsLoading(false)
    }
  }

  const fetchSubmissions = async (homeworkId) => {
    setIsLoadingSubmissions(true)
    try {
      const response = await fetch(`${api}student/homework-submission/${homeworkId}/`, {
        headers: {
          'Authorization': `Bearer ${jwt}`
        }
      })
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      const data = await response.json()
      setSubmissions(data)
    } catch (e) {
      console.error("Failed to fetch submissions:", e)
      setError("Failed to load submissions. Please try again later.")
    } finally {
      setIsLoadingSubmissions(false)
    }
  }

  const onReviewSubmit = async (values) => {
    setIsSubmitting(true)
    try {
      const response = await fetch(`${api}student/homework-submission/${selectedSubmission.id}/`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${jwt}`
        },
        body: JSON.stringify(values),
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const result = await response.json()
      console.log('Review submitted successfully:', result)
      setMessage("Review has been successfully submitted.")
      reviewForm.reset()
      setIsReviewDialogOpen(false)
      fetchSubmissions(selectedHomework.id)
    } catch (error) {
      console.error('There was an error with the request:', error)
      setMessage("There was an error submitting the review. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  useEffect(() => {
    fetchHomeworks()
  }, [])

  return (
    <Card className="w-full mx-auto overflow-hidden">
      <CardHeader className="bg-gradient-to-r from-blue-600 to-blue-500 text-white">
        <CardTitle className="text-2xl font-bold">
          {selectedHomework ? (
            <div className="flex items-center">
              <Button
                variant="ghost"
                size="sm"
                className="mr-2 text-white hover:text-blue-200"
                onClick={() => setSelectedHomework(null)}
              >
                <ArrowLeft className="h-4 w-4 mr-1" />
                Back
              </Button>
              Homework Submissions
            </div>
          ) : (
            "Homework Management"
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        {selectedHomework ? (
          <div>
            <h2 className="text-2xl font-semibold mb-4">{selectedHomework.title} - Submissions</h2>
            {isLoadingSubmissions ? (
              <div className="flex justify-center items-center h-64">
                <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
              </div>
            ) : (
              <ScrollArea className="h-[60vh]">
                <motion.div
                  variants={containerVariants}
                  initial="hidden"
                  animate="visible"
                  className="space-y-4"
                >
                  {submissions.map((submission) => (
                    <motion.div key={submission.id} variants={itemVariants}>
                      <Card className="overflow-hidden transition-shadow hover:shadow-lg">
                        <CardHeader className="bg-gray-50 dark:bg-gray-800">
                          <CardTitle className="text-lg font-semibold flex items-center justify-between">
                            <span className="flex items-center">
                              <FileText className="h-5 w-5 mr-2 text-blue-500" />
                              Submission #{submission.id}
                            </span>
                            <Badge variant={submission.is_late ? "destructive" : "default"}>
                              {submission.is_late ? "Late" : "On Time"}
                            </Badge>
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="p-4">
                          <p className="text-sm text-gray-600 dark:text-gray-300 mb-2">
                            Submitted at: {format(new Date(submission.submitted_at), 'PPP HH:mm:ss')}
                          </p>
                          {submission.submitted_file && (
                            <a
                              href={submission.submitted_file}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-500 hover:underline mb-2 inline-block"
                            >
                              View Submitted File
                            </a>
                          )}
                          <div className="mt-2 space-y-1">
                            <div className="flex items-center">
                              <Star className="h-4 w-4 mr-2 text-yellow-500" />
                              <span className="font-semibold">Grade:</span>
                              <span className="ml-2">{submission.grade ?? 'Not graded'}</span>
                            </div>
                            <div>
                              <span className="font-semibold">Feedback:</span>
                              <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                                {submission.feedback ?? 'No feedback provided'}
                              </p>
                            </div>
                          </div>
                        </CardContent>
                        <CardFooter className="bg-gray-50 dark:bg-gray-800">
                          <Button
                            onClick={() => {
                              setSelectedSubmission(submission)
                              setIsReviewDialogOpen(true)
                            }}
                            className="w-full bg-blue-500 hover:bg-blue-600 text-white"
                          >
                            Review Submission
                          </Button>
                        </CardFooter>
                      </Card>
                    </motion.div>
                  ))}
                </motion.div>
              </ScrollArea>
            )}
          </div>
        ) : (
          <>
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
                      name="title"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center">
                            <BookOpen className="h-4 w-4 mr-2 text-blue-500" />
                            Title
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="Homework title" {...field} className="bg-gray-50 dark:bg-gray-800" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </motion.div>

                  <motion.div className='mt-6' variants={itemVariants}>
                    <FormField
                      control={form.control}
                      name="description"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center">
                            <ClockIcon className="h-4 w-4 mr-2 text-green-500" />
                            Description
                          </FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="Describe the homework"
                              className="resize-none bg-gray-50 dark:bg-gray-800"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </motion.div>

                  <motion.div className='mt-6' variants={itemVariants}>
                    <FormField
                      control={form.control}
                      name="dueDate"
                      render={({ field }) => (
                        <FormItem className="flex flex-col">
                          <FormLabel className="flex items-center">
                            <CalendarIcon className="h-4 w-4 mr-2 text-purple-500" />
                            Due Date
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
                                    <span>Pick a due date</span>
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
                                disabled={(date) =>
                                  date < new Date() || date > new Date("2100-01-01")
                                }
                                initialFocus
                              />
                            </PopoverContent>
                          </Popover>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </motion.div>

                  {message && (
                    <motion.div 
                      className={`mt-4 p-2 rounded ${message.includes("error") ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3 }}
                    >
                      {message}
                    </motion.div>
                  )}

                  <motion.div className='mt-6' variants={itemVariants}>
                    <Button 
                      type="submit" 
                      className="w-full bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-700 hover:to-blue-600 text-white"
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Creating Homework...
                        </>
                      ) : (
                        "Create Homework"
                      )}
                    </Button>
                  </motion.div>
                </motion.div>
              </form>
            </Form>

            <div className="mt-8">
              <h2 className="text-xl font-semibold mb-4">Homework List</h2>
              {isLoading ? (
                <div className="flex justify-center items-center h-64">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                </div>
              ) : error ? (
                <div className="text-center text-red-500">{error}</div>
              ) : (
                <ScrollArea className="h-[60vh]">
                  <motion.div
                    variants={containerVariants}
                    initial="hidden"
                    animate="visible"
                    className="space-y-4"
                  >
                    {homeworks.map((homework) => (
                      <motion.div key={homework.id} variants={itemVariants}>
                        <Card 
                          className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow"
                          onClick={() => {
                            setSelectedHomework(homework)
                            fetchSubmissions(homework.id)
                          }}
                        >
                          <CardHeader className="bg-gray-100 dark:bg-gray-800">
                            <CardTitle className="text-lg font-semibold flex items-center">
                              <BookOpen className="h-5 w-5 mr-2 text-blue-500" />
                              {homework.title}
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="p-4">
                            <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">{homework.description}</p>
                            <div className="flex justify-between text-sm text-gray-500 dark:text-gray-400">
                              <div className="flex items-center">
                                <CalendarIcon className="h-4 w-4 mr-1" />
                                Assigned: {format(new Date(homework.assigned_date), 'PPP')}
                              </div>
                              <div className="flex items-center">
                                <ClockIcon className="h-4 w-4 mr-1" />
                                Due: {format(new Date(homework.due_at), 'PPP')}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    ))}
                  </motion.div>
                </ScrollArea>
              )}
            </div>
          </>
        )}
      </CardContent>

      <Dialog open={isReviewDialogOpen} onOpenChange={setIsReviewDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review Submission</DialogTitle>
            <DialogDescription>
              Provide feedback and grade for the submission.
            </DialogDescription>
          </DialogHeader>
          <Form {...reviewForm}>
            <form onSubmit={reviewForm.handleSubmit(onReviewSubmit)} className="space-y-4">
              <FormField
                control={reviewForm.control}
                name="feedback"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Feedback</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Provide feedback for the student"
                        className="resize-none"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={reviewForm.control}
                name="grade"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Grade</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        placeholder="Enter grade (0-100)"
                        {...field}
                        onChange={(e) => field.onChange(parseInt(e.target.value, 10))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <Send className="mr-2 h-4 w-4" />
                      Submit Review
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </Card>
  )
}

