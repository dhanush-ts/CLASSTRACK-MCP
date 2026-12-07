'use client'

import React, { useState } from 'react'
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { AlertCircle, Send } from 'lucide-react'
// import { useToast } from "@/components/ui/use-toast"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { api } from '@/api'

export const Alert = () => {
  const [message, setMessage] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
//   const { toast } = useToast()

  const handleSendAlert = async () => {
    if (!message.trim()) {
      ({
        title: "Error",
        description: "Please enter a message before sending the alert.",
        variant: "destructive",
      })
      return
    }

    setIsLoading(true)
    try {
      const response = await fetch(`${api}features/notification/emergency/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${JSON.parse(localStorage.getItem('jwt') || '{}')}`
        },
        body: JSON.stringify({ message })
      })

      if (!response.ok) {
        throw new Error('Failed to send emergency notification')
      }

    //   toast({
    //     title: "Success",
    //     description: "Emergency notification sent successfully.",
    //   })
      setMessage('')
      setIsDialogOpen(false)
    } catch (error) {
      console.error('Error sending emergency notification:', error)
    //   toast({
    //     title: "Error",
    //     description: "Failed to send emergency notification. Please try again.",
    //     variant: "destructive",
    //   })
    // } finally {
    //   setIsLoatoastding(false)
    }
  }

  return (
    <div className="container mx-auto p-4 max-w-2xl">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-2xl font-bold text-red-600 flex items-center">
            <AlertCircle className="mr-2" />
            Emergency Alert System
          </CardTitle>
          <CardDescription>
            Use this form to send emergency notifications to all users.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="message" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                Alert Message
              </label>
              <Input
                id="message"
                placeholder="Enter emergency alert message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full"
              />
            </div>
          </div>
        </CardContent>
        <CardFooter>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button className="w-full bg-red-600 hover:bg-red-700 text-white">
                <Send className="mr-2 h-4 w-4" /> Send Emergency Alert
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Confirm Emergency Alert</DialogTitle>
                <DialogDescription>
                  Are you sure you want to send this emergency alert? This action cannot be undone.
                </DialogDescription>
              </DialogHeader>
              <div className="mt-4 p-4 bg-gray-100 rounded-md">
                <p className="text-sm font-medium">Message:</p>
                <p className="mt-1">{message}</p>
              </div>
              <DialogFooter className="mt-4">
                <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                <Button 
                  onClick={handleSendAlert} 
                //   disabled={isLoading}
                  className="bg-red-600 hover:bg-red-700 text-white"
                >
                  {isLoading ? 'Sending...' : 'Send Alert'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardFooter>
      </Card>
    </div>
  )
}