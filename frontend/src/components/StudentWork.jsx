"use client"

import React, { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { format } from 'date-fns'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { motion, AnimatePresence } from 'framer-motion'
import { CalendarIcon, ClockIcon, BookOpen, Upload, Eye, FileText, CheckCircle, XCircle } from 'lucide-react'

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Progress } from "@/components/ui/progress"
import { api } from '@/api'
import { toast } from 'react-toastify'

const formSchema = z.object({
  submitted_file: z.instanceof(File).optional().nullable(),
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

export const StudentWork = () => {
  const { id } = useParams()
  const [homeworks, setHomeworks] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [selectedHomework, setSelectedHomework] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isSubmitDialogOpen, setIsSubmitDialogOpen] = useState(false)
  const [isFeedbackDialogOpen, setIsFeedbackDialogOpen] = useState(false)
  const [selectedSubmission, setSelectedSubmission] = useState(null)

  const jwt = JSON.parse(localStorage.getItem("jwt") || '""')

  const form = useForm({
    resolver: zodResolver(formSchema),
  })

  useEffect(() => {
    fetchHomeworks()
  }, [id])

  const fetchHomeworks = async () => {
    setIsLoading(true)
    try {
      const response = await fetch(`${api}student/homework/${id}/`, {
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
    }
  }

  const onSubmit = async (values) => {
    if (!selectedHomework) return

    const formData = new FormData()
    formData.append('homework_id', selectedHomework.id.toString())
    if (values.submitted_file) {
      formData.append('submitted_file', values.submitted_file)
    }

    try {
      const response = await fetch(`${api}student/homework-submission/`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${jwt}`
        },
        body: formData
      })

      if (!response.ok) {
        toast.error("Failed to submit the assignment");
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      await response.json()
      setIsSubmitDialogOpen(false)
      fetchSubmissions(selectedHomework.id)
      toast.success("Successfully submitted the assignment");
    } catch (error) {
      console.error('There was an error submitting the homework:', error)
      setError("Failed to submit homework. Please try again.")
    }
  }

  return (
    <Card className="w-full mx-auto overflow-hidden">
      <CardHeader className="bg-gradient-to-r from-blue-600 to-blue-500 text-white">
        <CardTitle className="text-2xl font-bold">Student Homework</CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        {isLoading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-32 w-32 border-t-2 border-b-2 border-blue-500"></div>
          </div>
        ) : error ? (
          <div className="text-center text-red-500">{error}</div>
        ) : (
          <ScrollArea className="p-2">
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
                      <CardTitle className="text-lg font-semibold flex items-center justify-between">
                        <span className="flex items-center">
                          <BookOpen className="h-5 w-5 mr-2 text-blue-500" />
                          {homework.title}
                        </span>
                        <Button 
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedHomework(homework)
                            setIsSubmitDialogOpen(true)
                          }}
                        >
                          Submit
                        </Button>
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
                    {selectedHomework?.id === homework.id && (
                      <CardFooter className="bg-gray-50 dark:bg-gray-800 p-4">
                        <div className="w-full">
                          <h3 className="text-lg font-semibold mb-4">Previous Submissions</h3>
                          {submissions.length > 0 ? (
                            <AnimatePresence>
                              <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="space-y-4"
                              >
                                {submissions.map((submission, index) => (
                                  <motion.div
                                    key={submission.id}
                                    initial={{ y: 20, opacity: 0 }}
                                    animate={{ y: 0, opacity: 1 }}
                                    transition={{ delay: index * 0.1 }}
                                  >
                                    <Card className="bg-white dark:bg-gray-700 shadow-sm hover:shadow-md transition-shadow">
                                      <CardContent className="p-4">
                                        <div className="flex items-center justify-between">
                                          <div className="flex items-center space-x-2">
                                            <FileText className="h-5 w-5 text-blue-500" />
                                            <span className="font-medium">Submission #{submission.id}</span>
                                          </div>
                                          <TooltipProvider>
                                            <Tooltip>
                                              <TooltipTrigger>
                                                <Badge variant={submission.is_late ? "destructive" : "default"}>
                                                  {submission.is_late ? "Late" : "On Time"}
                                                </Badge>
                                              </TooltipTrigger>
                                              <TooltipContent>
                                                {submission.is_late ? "Submitted after the due date" : "Submitted before the due date"}
                                              </TooltipContent>
                                            </Tooltip>
                                          </TooltipProvider>
                                        </div>
                                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                                          Submitted: {format(new Date(submission.submitted_at), 'PPP HH:mm:ss')}
                                        </p>
                                        {submission.submitted_file && (
                                          <a
                                            href={submission.submitted_file}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-blue-500 hover:underline mt-2 inline-block"
                                          >
                                            View Submitted File
                                          </a>
                                        )}
                                        <div className="mt-4">
                                          {submission.grade !== null ? (
                                            <div className="space-y-2">
                                              <div className="flex items-center justify-between">
                                                <span className="font-medium">Grade:</span>
                                                <span>{submission.grade}/100</span>
                                              </div>
                                              <Progress value={submission.grade} className="w-full" />
                                              <Button
                                                variant="outline"
                                                size="sm"
                                                className="w-full mt-2"
                                                onClick={() => {
                                                  setSelectedSubmission(submission)
                                                  setIsFeedbackDialogOpen(true)
                                                }}
                                              >
                                                <Eye className="h-4 w-4 mr-2" />
                                                View Feedback
                                              </Button>
                                            </div>
                                          ) : (
                                            <div className="flex items-center justify-center bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200 rounded-md p-2">
                                              <ClockIcon className="h-5 w-5 mr-2" />
                                              <span>Not yet reviewed</span>
                                            </div>
                                          )}
                                        </div>
                                      </CardContent>
                                    </Card>
                                  </motion.div>
                                ))}
                              </motion.div>
                            </AnimatePresence>
                          ) : (
                            <p className="text-center text-gray-500 dark:text-gray-400">No submissions yet.</p>
                          )}
                        </div>
                      </CardFooter>
                    )}
                  </Card>
                </motion.div>
              ))}
            </motion.div>
          </ScrollArea>
        )}
      </CardContent>

      <Dialog open={isSubmitDialogOpen} onOpenChange={setIsSubmitDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit Homework</DialogTitle>
            <DialogDescription>
              Upload your homework file for submission.
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="submitted_file"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Upload File</FormLabel>
                    <FormControl>
                      <Input
                        type="file"
                        onChange={(e) => field.onChange(e.target.files ? e.target.files[0] : null)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="submit">
                  <Upload className="mr-2 h-4 w-4" />
                  Submit Homework
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={isFeedbackDialogOpen} onOpenChange={setIsFeedbackDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Homework Feedback</DialogTitle>
          </DialogHeader>
          {selectedSubmission && (
            <div className="space-y-4">
              <div>
                <h4 className="font-semibold mb-2">Grade</h4>
                <div className="flex items-center space-x-2">
                  <Progress value={selectedSubmission.grade} className="w-full" />
                  <span className="font-bold">{selectedSubmission.grade}/100</span>
                </div>
              </div>
              <div>
                <h4 className="font-semibold mb-2">Feedback</h4>
                <Card className="bg-gray-50 dark:bg-gray-800 p-4">
                  <p className="text-sm">
                    {selectedSubmission.feedback || 'No feedback provided.'}
                  </p>
                </Card>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  )
}

