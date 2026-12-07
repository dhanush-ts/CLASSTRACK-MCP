'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { api } from '@/api'
import { Button } from "@/components/ui/button"
import { Search, ArrowLeft, Loader2 } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { motion, AnimatePresence } from 'framer-motion'
import { toast } from 'react-toastify'

const SearchBar = ({ onSearch, placeholder }) => {
  const [query, setQuery] = useState('')

  const handleSearch = () => {
    onSearch(query)
  }

  return (
    <div className="flex w-full max-w-md items-center space-x-2">
      <Input
        type="text"
        placeholder={placeholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="border-blue-300 focus:border-blue-500 dark:border-blue-700 dark:focus:border-blue-500"
      />
      <Button 
        type="submit" 
        onClick={handleSearch} 
        className="bg-blue-500 hover:bg-blue-600 text-white transition-colors duration-300"
      >
        <Search className="mr-2 h-4 w-4" /> Search
      </Button>
    </div>
  )
}

export const StudentDetails = () => {
  const [studentSearchResults, setStudentSearchResults] = useState([])
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [jwt, setJwt] = useState(null)
  const [view, setView] = useState('main') // 'main' or 'student'
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const token = JSON.parse(localStorage.getItem('jwt'));
    setJwt(token)
  }, [])

  const handleApiCall = async (url, options = {}) => {
    if (!jwt) {
      throw new Error("No JWT token found")
    }

    const response = await fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        'Authorization': `Bearer ${jwt}`,
        'Content-Type': 'application/json',
      },
    })

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    return await response.json();
  }

  const handleStudentSearch = async (query) => {
    setLoading(true)
    try {
      const data = await handleApiCall(`${api}dashboard/student/search/`, {
        method: 'POST',
        body: JSON.stringify({ name: query })
      })
      if (data.ok){
        toast.success("Deails are retrieved")
      }
      setStudentSearchResults(data)
    } catch (error) {
      toast.error("Failed to search");
      console.error('Error searching for students:', error)
    }
    finally {
      setLoading(false)
    }
  }

  const handleStudentClick = async (rollno) => {
    setLoading(true)
    try {
      const data = await handleApiCall(`${api}dashboard/student/${rollno}/`)
      setSelectedStudent(data)
      setView('student')
    } catch (error) {
      console.error('Error fetching student details:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleBack = () => {
    setView('main')
    setSelectedStudent(null)
  }

  return (
    <div className='bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-indigo-950 min-h-screen text-blue-800 dark:text-blue-200 py-8'>
      <div className='container mx-auto px-4'>
        <AnimatePresence mode="wait">
          {view === 'main' && (
            <motion.div
              key="main"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="w-full max-w-4xl mx-auto shadow-xl">
                <CardHeader className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white">
                  <CardTitle className="text-2xl font-bold">Student Details</CardTitle>
                  <CardDescription className="text-blue-100">Search for a student by name or ID</CardDescription>
                </CardHeader>
                <CardContent className="pt-6">
                  <SearchBar onSearch={handleStudentSearch} placeholder="Enter student name or ID" />
                  
                  {loading ? (
                    <div className="flex justify-center items-center h-32">
                      <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
                    </div>
                  ) : studentSearchResults.length > 0 && (
                    <div className="mt-6 overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="text-blue-700 dark:text-blue-300">Roll No</TableHead>
                            <TableHead className="text-blue-700 dark:text-blue-300">Name</TableHead>
                            <TableHead className="text-blue-700 dark:text-blue-300">Department</TableHead>
                            <TableHead className="text-blue-700 dark:text-blue-300">Year</TableHead>
                            <TableHead className="text-blue-700 dark:text-blue-300">Section</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {studentSearchResults.map((student) => (
                            <TableRow 
                              key={student.rollno} 
                              onClick={() => handleStudentClick(student.rollno)} 
                              className="cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900 transition-colors duration-200"
                            >
                              <TableCell>{student.rollno}</TableCell>
                              <TableCell>{student.name}</TableCell>
                              <TableCell>{student.klass.department}</TableCell>
                              <TableCell>{student.klass.year}</TableCell>
                              <TableCell>{student.klass.section}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}

          {view === 'student' && selectedStudent && (
            <motion.div
              key="student"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="w-full max-w-4xl mx-auto shadow-xl">
                <CardHeader className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white">
                  <div className="flex justify-between items-center">
                    <Button onClick={handleBack} className="mb-4 w-fit text-blue-600 font-semibold hover:bg-gray-200 bg-white transition-colors duration-300">
                      <ArrowLeft className="mr-2 h-4 w-4" /> Back
                    </Button>
                  </div>
                    <CardTitle className="text-2xl font-bold text-center">Student Details</CardTitle>
                </CardHeader>
                <CardContent className="pt-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                    <div>
                      <h3 className="text-2xl font-semibold text-blue-700 dark:text-blue-300">{selectedStudent.profile.name}</h3>
                      <p className="text-blue-600 dark:text-blue-400">Roll No: {selectedStudent.profile.rollno}</p>
                    </div>
                    <div>
                      <p className="text-blue-600 dark:text-blue-400">Department: {selectedStudent.profile.klass.department}</p>
                      <p className="text-blue-600 dark:text-blue-400">Year: {selectedStudent.profile.klass.year}</p>
                      <p className="text-blue-600 dark:text-blue-400">Section: {selectedStudent.profile.klass.section}</p>
                    </div>
                  </div>
                  <h4 className="text-xl font-semibold mt-6 mb-4 text-blue-700 dark:text-blue-300">Subject Statistics</h4>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-blue-700 dark:text-blue-300">Subject</TableHead>
                          <TableHead className="text-blue-700 dark:text-blue-300">CAT1</TableHead>
                          <TableHead className="text-blue-700 dark:text-blue-300">CAT2</TableHead>
                          <TableHead className="text-blue-700 dark:text-blue-300">CAT3</TableHead>
                          <TableHead className="text-blue-700 dark:text-blue-300">Attendance</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedStudent.subject_stat.map((subject) => (
                          <TableRow key={subject.subject_code} className="hover:bg-blue-50 dark:hover:bg-blue-900 transition-colors duration-200">
                            <TableCell>{subject.subject_title}</TableCell>
                            <TableCell>{subject.cat1_mark}</TableCell>
                            <TableCell>{subject.cat2_mark}</TableCell>
                            <TableCell>{subject.cat3_mark}</TableCell>
                            <TableCell>{subject.attendance_percent.toFixed(2)}%</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

