import React, { useState } from 'react'
import { useParams } from 'react-router-dom' 
import { motion, AnimatePresence } from 'framer-motion'
import { api } from '../api'
import { LP } from './LP'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2, Upload, FileText, List, CheckCircle, XCircle } from 'lucide-react'
import { toast } from 'react-toastify'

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

export const LearningPath = () => {
  const [file, setFile] = useState(null)
  const [category, setCategory] = useState('0')
  const [name, setName] = useState('')
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const { id: subjectID } = useParams()

  const jwt = JSON.parse(localStorage.getItem("jwt") || '""')

  const handleFileChange = (e) => {
    if (e.target.files) {
      setFile(e.target.files[0])
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSuccess(false)
    setError('')
    setIsLoading(true)

    const formData = new FormData()
    if (file) formData.append('file', file)
    formData.append('category', category)
    formData.append('name', name)

    const url = `${api}student/material/${subjectID}/`

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${jwt}`,
        },
        body: formData,
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const data = await response.json()
      console.log('Success:', data)
      toast.success("Successfully posted materials")
      setSuccess(true)
      resetForm()
    } catch (error) {
      console.error('Error:', error)
      toast.error("Failed to post materials")
      setError('Failed to upload the file. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const resetForm = () => {
    setFile(null)
    setCategory('0')
    setName('')
  }

  return (
    <div className="min-h-screen p-4 bg-gradient-to-b from-blue-50 to-white dark:from-gray-900 dark:to-gray-800">
      <motion.div
        initial="hidden"
        animate="visible"
        variants={containerVariants}
      >
        <Card className="mx-auto overflow-hidden shadow-lg dark:bg-gray-800">
          <CardHeader className="bg-gradient-to-r from-blue-500 to-blue-600 text-white p-6">
            <CardTitle className="text-2xl font-bold flex items-center">
              <Upload className="mr-2 h-6 w-6" />
              Upload Learning Material
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <AnimatePresence>
              {success && (
                <motion.div
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.3 }}
                >
                  <Alert className="mb-4 bg-green-50 dark:bg-green-900 border-green-200 dark:border-green-800">
                    <AlertDescription className="text-green-700 dark:text-green-300 flex items-center">
                      <CheckCircle className="mr-2 h-4 w-4" />
                      File uploaded successfully!
                    </AlertDescription>
                  </Alert>
                </motion.div>
              )}
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.3 }}
                >
                  <Alert className="mb-4 bg-red-50 dark:bg-red-900 border-red-200 dark:border-red-800">
                    <AlertDescription className="text-red-700 dark:text-red-300 flex items-center">
                      <XCircle className="mr-2 h-4 w-4" />
                      {error}
                    </AlertDescription>
                  </Alert>
                </motion.div>
              )}
            </AnimatePresence>
            <form onSubmit={handleSubmit} className="space-y-4">
              <motion.div variants={itemVariants} className="space-y-2">
                <Label htmlFor="file" className="flex items-center text-blue-600 dark:text-blue-400">
                  <FileText className="mr-2 h-4 w-4" />
                  File
                </Label>
                <Input
                  type="file"
                  id="file"
                  onChange={handleFileChange}
                  className="cursor-pointer bg-blue-50 dark:bg-gray-700 border-blue-200 dark:border-gray-600 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
              </motion.div>
              <motion.div variants={itemVariants} className="space-y-2">
                <Label htmlFor="category" className="flex items-center text-blue-600 dark:text-blue-400">
                  <List className="mr-2 h-4 w-4" />
                  Category
                </Label>
                <Select value={category} onValueChange={setCategory} required>
                  <SelectTrigger className="bg-blue-50 dark:bg-gray-700 border-blue-200 dark:border-gray-600" id="category">
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                  <SelectContent className="bg-white dark:bg-gray-800">
                    <SelectItem value="0">Common</SelectItem>
                    <SelectItem value="1">Weak Learner</SelectItem>
                    <SelectItem value="2">Average</SelectItem>
                    <SelectItem value="3">Good</SelectItem>
                    <SelectItem value="4">Topper</SelectItem>
                  </SelectContent>
                </Select>
              </motion.div>
              <motion.div variants={itemVariants} className="space-y-2">
                <Label htmlFor="name" className="flex items-center text-blue-600 dark:text-blue-400">
                  <FileText className="mr-2 h-4 w-4" />
                  Name
                </Label>
                <Input
                  type="text"
                  id="name"
                  value={name}
                  className="bg-blue-50 dark:bg-gray-700 border-blue-200 dark:border-gray-600 focus:ring-blue-500 focus:border-blue-500"
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </motion.div>
              <motion.div variants={itemVariants}>
                <Button 
                  type="submit" 
                  className="w-full bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white transition-all duration-300 transform hover:scale-105" 
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="mr-2 h-4 w-4" />
                      Upload
                    </>
                  )}
                </Button>
              </motion.div>
            </form>
          </CardContent>
        </Card>
      </motion.div>
      <motion.div 
        className="mt-8"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
      >
        <LP />
      </motion.div>
    </div>
  )
}
