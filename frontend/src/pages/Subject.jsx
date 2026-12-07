import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { HomeIcon, CalendarDays, TableIcon, UserCheck, MessageCircleQuestion , UserRoundCheck , NotebookPen, FileSpreadsheet, LogOut, Menu, ArrowLeft, BookOpen, MessageSquare, Users, BarChart2, Loader2, BookOpenCheck, Images, Image } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { TimeTable } from "../Components/TimeTable"
import { LP } from "../Components/LP"
import { Feedback } from "../Components/Feedback"
import { Interactions } from "../Components/Interactions"
import { SutFeed } from '../Components/SutFeed'
import { api } from '../api'
import { LearningPath } from '../Components/LearningPath'
import { Dashboard } from '../Components/Dashboard'
import { OverallAttendance } from '../Components/OverallAttendance'
import { Single } from '../Components/Single'
import { StudentWork } from '@/components/StudentWork'
import { Teacherwork } from '@/components/Teacherwork'
import { OD } from '@/components/OD'
import { StuDoubt } from '@/components/StuDoubt'
import { Resources } from '@/components/Resources'
import { SubjectImages } from '@/components/SubjectImages'

const menuItems = [
  { id: 'marks', label: 'Marks', icon: HomeIcon },
  { id: 'learningPath', label: 'Learning Path', icon: BookOpen },
  { id: 'feedback', label: 'Feedback', icon: MessageSquare },
  { id: 'dash', label: 'Dashboard', icon: BarChart2, teacherOnly: true },
  { id: 'overall', label: 'Overall Attendance', icon: UserCheck, teacherOnly: true },
  { id: 'homework', label: 'Homework', icon: NotebookPen, teacherOnly: false },
  { id: 'od', label: 'On - Duty', icon: UserRoundCheck, teacherOnly: true },
  { id: 'doubt', label: 'Doubt room', icon: MessageCircleQuestion , teacherOnly: false },
  { id: 'resource', label: 'Resource', icon: BookOpenCheck , teacherOnly: false },
  { id: 'images', label: 'Images', icon: Image , teacherOnly: false },
]

const MotionButton = motion(Button)

export const Subject = () => {
  const { id } = useParams()
  const navi = useNavigate()
  const [activeTab, setActiveTab] = useState('marks')
  const [isMobile, setIsMobile] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const [examData, setExamData] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  const jwt = JSON.parse(localStorage.getItem("jwt"))
  const teacher = JSON.parse(localStorage.getItem("teacher"))

  useEffect(() => {
    if (!jwt) {
      navi("/")
    }
    const checkMobile = () => setIsMobile(window.innerWidth < 768)
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [jwt, navi])

  useEffect(() => {
    const fetchSubjects = async () => {
      setIsLoading(true)
      setError(null)
      const url = `${api}student/mark/${id}/`
      try {
        const res = await fetch(url, {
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
        setExamData(data)
        console.log(data)
      } catch (error) {
        console.error('There was an error with the request:', error)
        setError('Failed to fetch exam data. Please try again.')
      } finally {
        setIsLoading(false)
      }
    }
    fetchSubjects()
  }, [jwt, id])

  const handleTabClick = (tab) => {
    setActiveTab(tab)
    setIsOpen(false)
  }

  const handleLogout = () => {
    localStorage.removeItem("jwt")
    localStorage.removeItem("teacher")
    navi("/")
  }

  const SidebarContent = () => (
    <motion.div 
      className="h-screen w-full bg-gradient-to-b from-blue-50 to-white dark:from-gray-900 dark:to-gray-800"
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3 }}
    >
      <ScrollArea className="flex-1">
        <div className="space-y-4 py-4">
          <div className="px-3">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <MotionButton
                    variant="ghost"
                    className="w-full mb-6 justify-start text-blue-700 dark:text-blue-300 hover:bg-blue-100 hover:text-blue-800 dark:hover:bg-blue-900 dark:hover:text-blue-200"
                    onClick={() => navi("/nwhm")}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back
                  </MotionButton>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Return to previous page</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <div className="space-y-1">
              <AnimatePresence>
                {menuItems.map((item) => (
                  (!item.teacherOnly || (teacher && item.teacherOnly)) && (
                    <TooltipProvider key={item.id}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <MotionButton
                            variant={activeTab === item.id ? "secondary" : "ghost"}
                            className={cn(
                              "w-full justify-start",
                              activeTab === item.id
                                ? "bg-blue-700 text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-700"
                                : "text-blue-700 dark:text-blue-300 hover:bg-blue-100 hover:text-blue-800 dark:hover:bg-blue-900 dark:hover:text-blue-200"
                            )}
                            onClick={() => handleTabClick(item.id)}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -20 }}
                            transition={{ duration: 0.2 }}
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                          >
                            <item.icon className="mr-2 h-4 w-4" />
                            {item.label}
                          </MotionButton>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>View {item.label}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )
                ))}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </ScrollArea>        
      <motion.div 
        className="absolute bottom-0 left-0 right-0 p-4"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.2 }}
      >
        <TooltipProvider>
          <Tooltip>   
            <TooltipTrigger asChild>
              <Button 
                variant="outline" 
                className="justify-start w-fit text-red-600 dark:text-red-400 hover:bg-red-100 hover:text-red-700 dark:hover:bg-red-900 dark:hover:text-red-300"
                onClick={handleLogout}
              >
                <LogOut className="mr-2 h-4 w-4" />
                Logout
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Log out of your account</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </motion.div>
    </motion.div>
  )

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-blue-50 dark:bg-gray-900">
        <Loader2 className="h-8 w-8 animate-spin text-blue-700 dark:text-blue-300" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex h-screen items-center justify-center bg-blue-50 dark:bg-gray-900 p-4">
        <Alert variant="destructive">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <div className="flex h-screen overflow-hidden bg-gradient-to-br from-blue-50 to-white dark:from-gray-900 dark:to-gray-800">
      {isMobile ? (
        <Sheet open={isOpen} onOpenChange={setIsOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon" className="md:hidden fixed top-4 left-4 z-40">
              <Menu className="h-4 w-4" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[240px] sm:w-[300px] p-0">
            <SidebarContent />
          </SheetContent>
        </Sheet>
      ) : (
        <motion.div 
          className="hidden md:block w-64 border-r border-blue-200 dark:border-blue-800 bg-gradient-to-b from-blue-50 to-white dark:from-gray-900 dark:to-gray-800"
          initial={{ x: -64 }}
          animate={{ x: 0 }}
          transition={{ duration: 0.3 }}
        >
          <SidebarContent />
        </motion.div>
      )}
      <motion.main 
        className="flex-1 overflow-y-auto p-6 bg-white dark:bg-gray-900 text-blue-900 dark:text-blue-100"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
      >
        <AnimatePresence mode="wait">
          {activeTab === 'marks' && (
            <motion.div
              key="marks"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="marks-section"
            >
              <TimeTable examData={examData} id={id} teacher={teacher} />
            </motion.div>
          )}
          {activeTab === 'learningPath' && (
            <motion.div
              key="learningPath"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="learning-path-section"
            >
              {teacher ? <LearningPath id={id} /> : <LP jwt={jwt} />}
            </motion.div>
          )}
          {activeTab === 'feedback' && (
            <motion.div
              key="feedback"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="feedback-section"
            >
              {teacher ? <Feedback id={id} jwt={jwt} /> : <SutFeed subject_id={id} jwt={jwt} />}
            </motion.div>
          )}
          {activeTab === 'interaction' && teacher && (
            <motion.div
              key="interaction"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="interaction-section"
            >
              <Interactions id={id} jwt={jwt} />
            </motion.div>
          )}
          {activeTab === 'dash' && teacher && (
            <motion.div
              key="dash"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="dash-section"
            >
              <h1 className="text-2xl font-semibold mb-4 text-blue-700 dark:text-blue-300">Dashboard</h1>
              <Dashboard id={id} jwt={jwt} />
            </motion.div>
          )}
          {activeTab === 'homework' && (
            <motion.div
              key="homework"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="dash-section"
            >
              <h1 className="text-2xl font-semibold mb-4 text-blue-700 dark:text-blue-300">Homework</h1>
              {teacher ? <Teacherwork id={id} jwt={jwt} /> : <StudentWork subject_id={id} jwt={jwt} />}
            </motion.div>
          )}
          {activeTab === 'overall' && teacher && (
            <motion.div
              key="overall"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="overall-attendance-section"
            >
              <OverallAttendance id={id} jwt={jwt} />
            </motion.div>
          )}
          {activeTab === 'od' && teacher && (
            <motion.div
              key="od"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="od"
            >
              <OD id={id} jwt={jwt} />
            </motion.div>
          )}
          {activeTab === 'attendance'  && (
            <motion.div
              key="attendance"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="single-day-attendance-section"
            >
              <h1 className="text-2xl font-semibold mb-4 text-blue-700 dark:text-blue-300">Single Day Attendance</h1>
              <Single id={id} jwt={jwt} />
            </motion.div>
          )}
          {activeTab === 'doubt' && (
            <motion.div
              key="doubt"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="overall-attendance-section"
            >
              <StuDoubt teacher={teacher} />
            </motion.div>
          )}
          {activeTab === 'resource' && (!teacher) && (
            <motion.div
              key="resource"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="overall-attendance-section"
            >
              <Resources />
            </motion.div>
          )}
          {activeTab === 'images' && (!teacher) && (
            <motion.div
              key="images"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="images-section"
            >
              <SubjectImages id = {id} />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.main>
    </div>
  )
}
