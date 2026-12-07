'use client'

import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { api } from '../api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ChevronUp, ChevronDown, Download, Search, AlertCircle } from 'lucide-react'
import { useParams } from 'react-router-dom'

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { 
    opacity: 1,
    transition: { 
      staggerChildren: 0.05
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

export const OverallAttendance = () => {
  const [attendanceData, setAttendanceData] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [sortColumn, setSortColumn] = useState(null)
  const [sortDirection, setSortDirection] = useState("asc")
  const [searchTerm, setSearchTerm] = useState("")
  const params = useParams()
  const id = params.id

  useEffect(() => {
    const fetchAttendanceData = async () => {
      const jwtToken = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('jwt') || '""') : ''

      try {
        const response = await fetch(`${api}student/sub-attendance/${id}/overall/`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${jwtToken}`,
            'Content-Type': 'application/json'
          }
        })

        if (!response.ok) {
          throw new Error('Network response was not ok')
        }

        const result = await response.json()
        setAttendanceData(result.data)
      } catch (error) {
        console.error('Error fetching attendance data:', error)
        setError('Failed to fetch attendance data.')
      } finally {
        setLoading(false)
      }
    }

    fetchAttendanceData()
  }, [id])

  const handleSort = (column) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      setSortColumn(column)
      setSortDirection("asc")
    }
  }

  const SortIcon = ({ column }) => {
    if (sortColumn !== column) return null
    return sortDirection === "asc" ? (
      <ChevronUp className="ml-2 h-4 w-4" />
    ) : (
      <ChevronDown className="ml-2 h-4 w-4" />
    )
  }

  const sortedAndFilteredData = attendanceData
    .filter((entry) => {
      const searchTermLower = searchTerm.toLowerCase();
      
      const rollNoStr = (entry.rollno || "").toString().toLowerCase();
      const nameStr = (entry.name || "").toLowerCase();

      return (
        rollNoStr.includes(searchTermLower) ||
        nameStr.includes(searchTermLower)
      );
    })
    .sort((a, b) => {
      if (!sortColumn) return 0;

      const valueA = a[sortColumn] || "";
      const valueB = b[sortColumn] || "";

      const valueAStr = valueA.toString().toLowerCase();
      const valueBStr = valueB.toString().toLowerCase();

      if (valueAStr < valueBStr) return sortDirection === "asc" ? -1 : 1;
      if (valueAStr > valueBStr) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });

  const handleDownload = () => {
    const csvContent = [
      ["Roll Number", "Name", "Present", "Absent", "Attendance %"],
      ...sortedAndFilteredData.map(entry => {
        const totalAttendance = entry.present + entry.absent
        const attendancePercentage = totalAttendance === 0 ? 0 : (entry.present / totalAttendance) * 100
        return [
          entry.rollno,
          entry.name,
          entry.present,
          entry.absent,
          attendancePercentage.toFixed(2) + '%'
        ]
      })
    ].map(row => row.join(",")).join("\n")

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement("a")
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob)
      link.setAttribute("href", url)
      link.setAttribute("download", "attendance_report.csv")
      link.style.visibility = 'hidden'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    }
  }

  if (loading) {
    return (
      <Card className="w-full mx-auto bg-gradient-to-r from-blue-50 to-white dark:from-gray-900 dark:to-gray-800">
        <CardHeader>
          <CardTitle className="text-2xl font-bold text-blue-600 dark:text-blue-400">Overall Attendance</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Skeleton className="h-4 w-full bg-blue-200 dark:bg-blue-900" />
            <Skeleton className="h-4 w-full bg-blue-200 dark:bg-blue-900" />
            <Skeleton className="h-4 w-full bg-blue-200 dark:bg-blue-900" />
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={containerVariants}
    >
      <Card className="w-full mx-auto bg-gradient-to-r from-blue-50 to-white dark:from-gray-900 dark:to-gray-800 shadow-lg">
        <CardHeader className="border-b border-blue-200 dark:border-blue-800">
          <CardTitle className="text-2xl font-bold text-blue-600 dark:text-blue-400">Overall Attendance</CardTitle>
          <CardDescription className="text-blue-500 dark:text-blue-300">View and manage student attendance data</CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
              >
                <Alert variant="destructive" className="mb-4 bg-red-50 dark:bg-red-900 border-red-200 dark:border-red-800">
                  <AlertCircle className="h-4 w-4 mr-2" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div className="flex justify-between items-center mb-6" variants={itemVariants}>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-blue-400" />
              <Input
                placeholder="Search students..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 w-[250px] border-blue-200 dark:border-blue-800 focus:border-blue-500 dark:focus:border-blue-400"
              />
            </div>
            <Button 
              variant="outline" 
              className="border-blue-500 bg-blue-500 text-white hover:bg-blue-600 hover:text-white dark:hover:bg-blue-700 transition-colors duration-200"
              onClick={handleDownload}
            >
              <Download className="mr-2 h-4 w-4" />
              Export Report
            </Button>
          </motion.div>

          <motion.div 
            className="rounded-md border border-blue-200 dark:border-blue-800 shadow-sm overflow-hidden"
            variants={itemVariants}
          >
            <Table>
              <TableHeader>
                <TableRow className="bg-blue-100 dark:bg-blue-900">
                  <TableHead onClick={() => handleSort("rollno")} className="cursor-pointer text-blue-600 dark:text-blue-400 hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors duration-200">
                    Roll Number <SortIcon column="rollno" />
                  </TableHead>
                  <TableHead onClick={() => handleSort("name")} className="cursor-pointer text-blue-600 dark:text-blue-400 hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors duration-200">
                    Name <SortIcon column="name" />
                  </TableHead>
                  <TableHead onClick={() => handleSort("present")} className="cursor-pointer text-blue-600 dark:text-blue-400 hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors duration-200">
                    Present <SortIcon column="present" />
                  </TableHead>
                  <TableHead onClick={() => handleSort("absent")} className="cursor-pointer text-blue-600 dark:text-blue-400 hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors duration-200">
                    Absent <SortIcon column="absent" />
                  </TableHead>
                  <TableHead onClick={() => handleSort("attendancePercentage")} className="cursor-pointer text-blue-600 dark:text-blue-400 hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors duration-200">
                    Attendance % <SortIcon column="attendancePercentage" />
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <AnimatePresence>
                  {sortedAndFilteredData.map((entry, index) => {
                    const totalAttendance = entry.present + entry.absent
                    const attendancePercentage = totalAttendance === 0 ? 0 : (entry.present / totalAttendance) * 100
                    return (
                      <motion.tr
                        key={entry.rollno}
                        className={index % 2 === 0 ? 'bg-white dark:bg-gray-900' : 'bg-blue-50 dark:bg-gray-800'}
                        variants={itemVariants}
                        initial="hidden"
                        animate="visible"
                        exit="hidden"
                        layout
                      >
                        <TableCell className="text-sm text-blue-700 dark:text-blue-300">{entry.rollno}</TableCell>
                        <TableCell className="text-sm text-blue-700 dark:text-blue-300">{entry.name}</TableCell>
                        <TableCell className="text-sm text-blue-700 dark:text-blue-300">{entry.present}</TableCell>
                        <TableCell className="text-sm text-blue-700 dark:text-blue-300">{entry.absent}</TableCell>
                        <TableCell className="text-sm text-blue-700 dark:text-blue-300">
                          <div className="flex items-center">
                            <div className="w-16 bg-blue-200 dark:bg-blue-700 rounded-full h-2 mr-2">
                              <motion.div
                                className="h-full rounded-full bg-blue-500"
                                style={{ width: `${attendancePercentage}%` }}
                                initial={{ width: 0 }}
                                animate={{ width: `${attendancePercentage}%` }}
                                transition={{ duration: 0.5, ease: "easeInOut" }}
                              />
                            </div>
                            {attendancePercentage.toFixed(2)}%
                          </div>
                        </TableCell>
                      </motion.tr>
                    )
                  })}
                </AnimatePresence>
              </TableBody>
            </Table>
          </motion.div>
        </CardContent>
      </Card>
    </motion.div>
  )
}
