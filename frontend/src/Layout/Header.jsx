import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Moon, Sun, User, GraduationCap } from 'lucide-react'
import logo from "../asserts/logo.jpg"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import { api } from '../api'
import { GoogleTranslate } from '@/components/Translate'

export const Header = () => {

const handleChange = () => {
    setIsDarkMode(!isDarkMode);
    localStorage.setItem('dark',JSON.stringify(!isDarkMode));
  }

  const [isDarkMode, setIsDarkMode] = useState(JSON.parse(localStorage.getItem('dark')) || false);
  const [userData, setUserData] = useState(null)
  const navigate = useNavigate()

  const token = JSON.parse(localStorage.getItem('jwt'))
  const isTeacher = JSON.parse(localStorage.getItem('teacher') || localStorage.getItem('admin') || 'false')

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode)
  }, [isDarkMode])

  useEffect(() => {
    const fetchUserData = async () => {
      if (!token) return

      try {
        const response = await fetch(`${api}user/profile/`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })

        if (!response.ok) throw new Error('Failed to fetch user data')
        const data = await response.json()
        console.log(data)
        setUserData(data)
      } catch (error) {
        console.error('Error fetching user data:', error)
      }
    }

    fetchUserData()
  }, [token])

  const handleLogout = () => {
    localStorage.removeItem('jwt')
    localStorage.removeItem('teacher')
    navigate('/')
  }

  return (
    <nav className="border-b border-blue-200 from-blue-700 to-blue-500 bg-gradient-to-r dark:from-blue-700 to dark:to-blue-600">
      <div className="max-w-screen-xl flex flex-wrap items-center justify-between mx-auto p-4">
        <Link to="/" className="flex items-center space-x-3">
        <GraduationCap className='text-white w-12 h-12' />
          <span className="self-center text-white text-2xl font-semibold whitespace-nowrap">CLASS TRACK</span>
        </Link>
        <div className="flex items-center space-x-2">
      <GoogleTranslate />
          <Button
            variant="ghost"
            size="icon"
            className="border bg-gray-50 text-black hover:text-gray-800 hover:bg-gray-200"
            onClick={handleChange}
            aria-label="Toggle dark mode"
          >
            {isDarkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>

          {token && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="border text-black hover:text-gray-800 bg-gray-50 hover:bg-gray-200" size="icon">
                  <User className="h-5 w-5" />
                  <span className="sr-only">Open user menu</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end">
                <DropdownMenuLabel>My Account</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {userData && (
                  <>
                    <DropdownMenuItem>
                      <span className="font-medium">Name:</span> {userData.name}
                    </DropdownMenuItem>
                    {userData.rollno && (
                      <>
                        <DropdownMenuItem>
                          <span className="font-medium">Roll No:</span> {userData.rollno}
                        </DropdownMenuItem>
                        <DropdownMenuItem>
                          <span className="font-medium">Class:</span> {userData.klass?.department} - {userData.klass?.section}
                        </DropdownMenuItem>
                        <DropdownMenuItem>
                          <span className="font-medium">Year:</span> {userData.klass?.year}
                        </DropdownMenuItem>
                      </>
                    )}
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-red-500 focus:text-red-500" onSelect={handleLogout}>
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </nav>
  )
}