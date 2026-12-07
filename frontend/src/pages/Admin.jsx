import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChartLine , ListCollapse , TableIcon, UserCheck, PackageCheck , LogOut, Menu, AlertCircle } from 'lucide-react'
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"

import { Stats } from '@/components/Stats'
import { StudentDetails } from '@/components/Student'
import { TeacherDetails } from '@/components/Teacher'
import { Classes } from '@/components/Classes'
import { ResourceAdmin } from '@/components/ResourceAdmin'
import { Alert } from '@/components/Alert'

const menuItems = [
  { id: 'stats', label: 'Top Stats', icon: ChartLine  },
  { id: 'student-details', label: 'Student Details', icon: ListCollapse  },
  { id: 'teacher-details', label: 'Teacher Details', icon: TableIcon },
  { id: 'classes', label: 'Classes', icon: UserCheck },
  { id: 'resource', label: 'Resource', icon: PackageCheck  },
  { id: 'alert', label: 'Alert', icon: AlertCircle  },
]

export const Admin = () => {
  const navi = useNavigate()
  const [activeTab, setActiveTab] = useState('stats')
  const [isMobile, setIsMobile] = useState(false)
  const [isOpen, setIsOpen] = useState(false)

  const id = JSON.parse(localStorage.getItem("jwt"))
  const teacher = JSON.parse(localStorage.getItem("teacher"))

  useEffect(() => {
    const admin = JSON.parse(localStorage.getItem("admin"));
    if(!admin){
      navi("/");
    }
  }, [] )

  useEffect(() => {
    if (!id) {
      navi("/")
    }
    const checkMobile = () => setIsMobile(window.innerWidth < 768)
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [id, navi])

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
    <div className="h-screen w-full">
      <ScrollArea className="flex-1">
        <div className="space-y-4 py-4">
          <div className="px-3 py-2">
             <h2  className="mb-2 px-4 text-lg font-semibold tracking-tight">
              Dashboard
            </h2  >
            <div className="space-y-1">
              {menuItems.map((item) => (
                (!teacher || (teacher && item.id !== 'classes' && item.id !== 'attendanceTable')) && (
                  <Button
                    key={item.id}
                    variant={activeTab === item.id ? "secondary" : "ghost"}
                    className={activeTab === item.id ? "w-full justify-start text-white bg-blue-700 hover:bg-blue-800" : "w-full justify-start hover:bg-blue-200 hover:dark:bg-gray-900"}
                    onClick={() => handleTabClick(item.id)}
                  >
                    <item.icon className="mr-2 h-4 w-4" />
                    {item.label}
                  </Button>
                )
              ))}
            </div>
          </div>
        </div>
      </ScrollArea>        
      <div className="mt-32 p-4">
        <Button variant="outline" className="w-full justify-start" onClick={handleLogout}>
          <LogOut className="mr-2 h-4 w-4" />
          Logout
        </Button>
      </div>
    </div>
  )

  return (
    <div className="flex h-screen overflow-hidden">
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
        <div className="hidden md:block w-64 border-r bg-background">
          <SidebarContent />
        </div>
      )}
      <main className="flex-1 overflow-y-auto p-6">
        {activeTab === 'stats' && (
          <div className="home-section">
            <Stats />
          </div>
        )}
        {activeTab === 'student-details' && (
          <div className="events-section">
            <StudentDetails />
          </div>
        )}
        {activeTab === 'teacher-details' && (
          <div className="table-section">
            <TeacherDetails />
          </div>
        )}
        {activeTab === 'classes' && (!teacher) && (
          <div className="attendance-section">
            <Classes />
          </div>
        )}
        {activeTab === 'resource' && (!teacher) && (
          <div className="resource-section">
            <ResourceAdmin />
          </div>
        )}
        {activeTab === 'alert' && (!teacher) && (
          <div className="alert-section">
            <Alert />
          </div>
        )}
      </main>
    </div>
  )
}