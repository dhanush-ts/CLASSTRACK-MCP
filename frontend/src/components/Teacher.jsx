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

export const TeacherDetails = () => {
  const [teacherSearchResults, setTeacherSearchResults] = useState([])
  const [selectedTeacher, setSelectedTeacher] = useState(null)
  const [jwt, setJwt] = useState(null)
  const [view, setView] = useState('main') // 'main' or 'teacher'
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

    return await response.json()
  }

  const handleTeacherSearch = async (query) => {
    setLoading(true)
    try {
      const data = await handleApiCall(`${api}dashboard/staff/search/`, {
        method: 'POST',
        body: JSON.stringify({ name: query })
      })
      setTeacherSearchResults(data)
      toast.success('Search results loaded successfully');
    } catch (error) {
      console.error('Error searching for teachers:', error)
      toast.error(error.message);
    } finally {
      setLoading(false)
    }
  }

  const handleTeacherClick = async (id) => {
    setLoading(true)
    try {
      const data = await handleApiCall(`${api}dashboard/staff/${id}/`)
      setSelectedTeacher(data)
      setView('teacher')
    } catch (error) {
      console.error('Error fetching teacher details:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleBack = () => {
    setView('main')
    setSelectedTeacher(null)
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
                  <CardTitle className="text-2xl font-bold">Teacher Details</CardTitle>
                  <CardDescription className="text-blue-100">Search for a teacher by name</CardDescription>
                </CardHeader>
                <CardContent className="pt-6">
                  <SearchBar onSearch={handleTeacherSearch} placeholder="Enter teacher name" />
                  
                  {loading ? (
                    <div className="flex justify-center items-center h-32">
                      <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
                    </div>
                  ) : teacherSearchResults.length > 0 && (
                    <div className="mt-6 overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="text-blue-700 dark:text-blue-300">ID</TableHead>
                            <TableHead className="text-blue-700 dark:text-blue-300">Name</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {teacherSearchResults.map((teacher) => (
                            <TableRow 
                              key={teacher.id} 
                              onClick={() => handleTeacherClick(teacher.id)} 
                              className="cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900 transition-colors duration-200"
                            >
                              <TableCell>{teacher.id}</TableCell>
                              <TableCell>{teacher.name}</TableCell>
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

          {view === 'teacher' && selectedTeacher && (
            <motion.div
              key="teacher"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="w-full max-w-4xl mx-auto shadow-xl">
                <CardHeader className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white">
                  <Button onClick={handleBack} className="mb-4 w-fit text-blue-600 font-semibold hover:bg-gray-200 bg-white transition-colors duration-300">
                    <ArrowLeft className="mr-2 h-4 w-4" /> Back
                  </Button>
                  <CardTitle className="text-2xl font-bold text-center">Teacher Details</CardTitle>
                </CardHeader>
                <CardContent className="pt-6">
                  <h3 className="text-2xl font-semibold mb-4 text-center text-blue-700 dark:text-blue-300">{selectedTeacher[0].staff_name}</h3>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-blue-700 dark:text-blue-300">Subject</TableHead>
                          <TableHead className="text-blue-700 dark:text-blue-300">Class</TableHead>
                          <TableHead className="text-blue-700 dark:text-blue-300">Avg CAT1</TableHead>
                          <TableHead className="text-blue-700 dark:text-blue-300">Avg CAT2</TableHead>
                          <TableHead className="text-blue-700 dark:text-blue-300">Avg CAT3</TableHead>
                          <TableHead className="text-blue-700 dark:text-blue-300">Avg Attendance</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedTeacher.map((subject) => (
                          <TableRow key={subject.subject_code} className="hover:bg-blue-50 dark:hover:bg-blue-900 transition-colors duration-200">
                            <TableCell>{subject.subject_title}</TableCell>
                            <TableCell>{`${subject.class.department} ${subject.class.year}-${subject.class.section}`}</TableCell>
                            <TableCell>{subject.avg_cat1_mark.toFixed(2)}</TableCell>
                            <TableCell>{subject.avg_cat2_mark.toFixed(2)}</TableCell>
                            <TableCell>{subject.avg_cat3_mark.toFixed(2)}</TableCell>
                            <TableCell>{subject.avg_attendance_percent.toFixed(2)}%</TableCell>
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

