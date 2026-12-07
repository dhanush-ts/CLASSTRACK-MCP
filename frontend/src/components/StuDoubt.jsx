'use client'

import React, { useState, useEffect } from 'react'
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { api } from '@/api'
import { useParams } from 'react-router-dom';

export const StuDoubt = ({teacher}) => {
  const [threats, setThreats] = useState([])
  const [selectedThreat, setSelectedThreat] = useState(null)
  const [replies, setReplies] = useState([])
  const [newReply, setNewReply] = useState('')
  const [activeTab, setActiveTab] = useState('personal')
  const [newThreat, setNewThreat] = useState('')
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const { id } = useParams()

  useEffect(() => {
    fetchThreats(activeTab)
  }, [activeTab, id])

  const fetchThreats = async (type) => {
    const jwt = JSON.parse(localStorage.getItem('jwt'))
    try {
      const response = await fetch(`${api}student/doubt/${id}/${type}/`, {
        headers: {
          'Authorization': `Bearer ${jwt}`
        }
      })
      const data = await response.json()
      setThreats(data)
    } catch (error) {
      console.error('Error fetching threats:', error)
    }
  }

  const fetchReplies = async (threatId) => {
    const jwt = JSON.parse(localStorage.getItem('jwt'))
    try {
      const response = await fetch(`${api}student/answer/${threatId}/`, {
        headers: {
          'Authorization': `Bearer ${jwt}`
        }
      })
      const data = await response.json()
      setReplies(data)
    } catch (error) {
      console.error('Error fetching replies:', error)
    }
  }

  const handleThreatClick = (threat) => {
    setSelectedThreat(threat)
    fetchReplies(threat.id)
  }

  const handleSendReply = async () => {
    if (!newReply.trim()) return

    const jwt = JSON.parse(localStorage.getItem('jwt'))
    try {
      const response = await fetch(`${api}student/answer/${selectedThreat.id}/`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${jwt}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ content: newReply })
      })
      if (response.ok) {
        setNewReply('')
        fetchReplies(selectedThreat.id)
      }
    } catch (error) {
      console.error('Error sending reply:', error)
    }
  }

  const handleCreateThreat = async () => {
    if (!newThreat.trim()) return

    const jwt = JSON.parse(localStorage.getItem('jwt'))
    try {
      const response = await fetch(`${api}student/doubt/${id}/${activeTab}/`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${jwt}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ 
          question: newThreat,
          type: activeTab
        })
      })
      if (response.ok) {
        setNewThreat('')
        setIsDialogOpen(false)
        fetchThreats(activeTab)
      }
    } catch (error) {
      console.error('Error creating threat:', error)
    }
  }

  return (
    <div className="container mx-auto p-4 space-y-8">
      <Card>
        <CardHeader>
          <CardTitle>Student Doubts</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="personal">Personal Thread</TabsTrigger>
              <TabsTrigger value="common">Common Thread</TabsTrigger>
            </TabsList>
            <TabsContent value="personal" className="mt-4">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold">Personal Threats</h2>
                <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                  <DialogTrigger asChild>
                    {(!teacher) && <Button variant="outline">Create New Thread</Button>}
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Create a New Thread</DialogTitle>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="threat" className="text-right">
                        Thread
                        </Label>
                        <Textarea
                          id="threat"
                          value={newThreat}
                          onChange={(e) => setNewThreat(e.target.value)}
                          className="col-span-3"
                        />
                      </div>
                    </div>
                    <Button onClick={handleCreateThreat}>Create Thread</Button>
                  </DialogContent>
                </Dialog>
              </div>
              <ThreatList threats={threats} onThreatClick={handleThreatClick} />
            </TabsContent>
            <TabsContent value="common" className="mt-4">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold">Common Threads</h2>
                <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                  <DialogTrigger asChild>
                  {(!teacher) && <Button variant="outline">Create New Thread</Button>}
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Create a New Thread</DialogTitle>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="threat" className="text-right">
                        Thread
                        </Label>
                        <Textarea
                          id="threat"
                          value={newThreat}
                          onChange={(e) => setNewThreat(e.target.value)}
                          className="col-span-3"
                        />
                      </div>
                    </div>
                    <Button onClick={handleCreateThreat}>Create Thread</Button>
                  </DialogContent>
                </Dialog>
              </div>
              <ThreatList threats={threats} onThreatClick={handleThreatClick} />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {selectedThreat && (
        <Card>
          <CardHeader>
            <CardTitle>Selected Threat: {selectedThreat.question}</CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[400px] w-full rounded-md border p-4">
              {replies.map((reply) => (
                <div key={reply.id} className="flex items-start space-x-4 mb-4">
                  <Avatar>
                    <AvatarImage src={reply.student_author?.profile_photo || '/placeholder-avatar.png'} />
                    <AvatarFallback>{reply.student_author?.name[0] || reply.staff_author?.name[0]}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 space-y-1">
                    <p className="text-sm font-medium leading-none">
                      {reply.student_author ? reply.student_author.name : reply.staff_author.name}
                    </p>
                    <p className="text-sm text-muted-foreground">{reply.content}</p>
                    <p className="text-xs text-muted-foreground">{new Date(reply.created_at).toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </ScrollArea>
            <div className="flex gap-2 mt-4">
              <Input
                type="text"
                value={newReply}
                onChange={(e) => setNewReply(e.target.value)}
                placeholder="Type your reply..."
                className="flex-grow"
              />
              <Button onClick={handleSendReply}>Send</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function ThreatList({ threats, onThreatClick }) {
  return (
    <ScrollArea className="h-[300px]">
      <div className="space-y-2">
        {threats.map((threat) => (
          <Card key={threat.id} className="cursor-pointer hover:bg-accent" onClick={() => onThreatClick(threat)}>
            <CardContent className="p-4">
              <p className="font-semibold">{threat.question}</p>
              <p className="text-sm text-muted-foreground">
                By: {threat.student.name} - {new Date(threat.created_at).toLocaleString()}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </ScrollArea>
  )
}

