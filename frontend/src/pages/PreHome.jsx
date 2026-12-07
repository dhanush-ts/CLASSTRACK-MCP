import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { HomeIcon, CalendarDays, TableIcon, UserCheck, FileSpreadsheet, LogOut, Menu, Loader2, PackageCheck } from 'lucide-react';
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

// Assume these components are imported from their respective files
import { Home } from './Home';
import { Table } from '@/components/Table';
import { StuEve } from '@/components/StuEve';
import { Events } from '@/components/Events';
import { Attendance } from '@/components/Attendance';
import { AttendanceTable } from '@/components/AttendenceTable';
import { Resource } from '@/components/Resource';

const menuItems = [
  { id: 'home', label: 'Home', icon: HomeIcon, roles: ['teacher', 'student'] },
  { id: 'events', label: 'Events', icon: CalendarDays, roles: ['teacher', 'student'] },
  { id: 'table', label: 'Table', icon: TableIcon, roles: ['student','teacher'] },
  { id: 'resource', label: 'Resource', icon: PackageCheck, roles: ['teacher'] },
  { id: 'attendance', label: 'Attendance', icon: UserCheck, roles: ['student'] },
  { id: 'attendanceTable', label: 'Attendance Table', icon: FileSpreadsheet, roles: ['student'] },
];

const MotionButton = motion(Button);

export const PreHome = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('home');
  const [isMobile, setIsMobile] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const userRole = JSON.parse(localStorage.getItem("teacher")) ? 'teacher' : 'student';

  useEffect(() => {
    const id = JSON.parse(localStorage.getItem("jwt"));
    if (!id) {
      navigate("/");
    } else {
      setIsLoading(false);
    }
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, [navigate]);

  const handleTabClick = (tab) => {
    setActiveTab(tab);
    setIsOpen(false);
  };

  const handleLogout = () => {
    setIsLoading(true);
    try {
      localStorage.removeItem("jwt");
      localStorage.removeItem("teacher");
      navigate("/");
    } catch (err) {
      setError("Failed to log out. Please try again.");
      setIsLoading(false);
    }
  };

  const SidebarContent = () => (
    <motion.div 
      className="h-full w-full bg-gradient-to-b from-gray-100 to-white dark:from-gray-800 dark:to-gray-900"
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3 }}
    > 
      <ScrollArea className="h-[calc(100vh-5rem)]">
        <div className="space-y-4 py-4">
          <div className="px-3 py-2">
            <h2 className="mb-2 px-4 text-lg font-semibold tracking-tight text-blue-800 dark:text-white">
              Dashboard
            </h2>
            <div className="space-y-1">
              <AnimatePresence>
                {menuItems.map((item) => (
                  item.roles.includes(userRole) && (
                    <TooltipProvider key={item.id}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <MotionButton
                            variant={activeTab === item.id ? "secondary" : "ghost"}
                            className={cn(
                              "w-full justify-start",
                              activeTab === item.id 
                                ? "text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-700" 
                                : "hover:bg-blue-100 hover:text-blue-700 dark:hover:bg-gray-800 dark:hover:text-blue-300"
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
        className="absolute bottom-4 left-4 right-4"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.2 }}
      >
        <Button 
          variant="outline" 
          className="justify-start w-fit hover:bg-red-100 hover:text-red-700 dark:hover:bg-red-900 dark:hover:text-red-300"
          onClick={handleLogout}
        >
          <LogOut className="mr-2 h-4 w-4" />
          Logout
        </Button>
      </motion.div>
    </motion.div>
  );

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-blue-50 dark:bg-gray-900">
        <Loader2 className="h-8 w-8 animate-spin text-blue-700 dark:text-blue-300" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-screen items-center justify-center bg-blue-50 dark:bg-gray-900 p-4">
        <Alert variant="destructive">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-white dark:bg-gray-900">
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
        className="flex-1 overflow-y-auto p-6 bg-gradient-to-r from-white to-blue-50 dark:from-gray-900 dark:to-gray-800"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
      >
        <AnimatePresence mode="wait">
          {activeTab === 'home' && (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="home-section"
            >
              <Home />
            </motion.div>
          )}
          {activeTab === 'events' && (
            <motion.div
              key="events"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="events-section"
            >
              {userRole === 'teacher' ? <Events /> : <StuEve />}
            </motion.div>
          )}
          {activeTab === 'table' && (
            <motion.div
              key="table"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="table-section"
            >
              <Table />
            </motion.div>
          )}
          {activeTab === 'attendance' && userRole === 'student' && (
            <motion.div
              key="attendance"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="attendance-section"
            >
              <Attendance />
            </motion.div>
          )}
          {activeTab === 'attendanceTable' && userRole === 'student' && (
            <motion.div
              key="attendanceTable"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="attendance-table-section"
            >
              <AttendanceTable />
            </motion.div>
          )}
          {activeTab === 'resource' && userRole === 'teacher' && (
            <motion.div
              key="resource"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="resource-section"
            >
              <Resource />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.main>
    </div>
  );
};