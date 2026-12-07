import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../api';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { FileIcon, XCircle, HelpCircle, Send, Download, Loader2 } from 'lucide-react';
import { toast } from 'react-toastify';
import ReactMarkdown from 'react-markdown'

const containerVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { 
    opacity: 1, 
    y: 0,
    transition: { 
      type: "spring",
      stiffness: 100,
      damping: 15
    }
  },
  exit: { 
    opacity: 0, 
    y: -20,
    transition: { 
      ease: "easeInOut"
    }
  }
};

export const LPC = ({ file, index, id }) => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const jwt = JSON.parse(localStorage.getItem('jwt'));
  const [response, setResponse] = useState('');
  const [questionsList, setQuestionsList] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const isTeacher = localStorage.getItem('teacher') === 'true';

  const handleDialogOpen = () => setIsDialogOpen(true);
  const handleDialogClose = () => setIsDialogOpen(false);

  const handleQuestionChange = (e) => setQuestion(e.target.value);

  console.log(file.id)

  const handleDelete = async () => {
    if (!isTeacher) {
      console.error("Only teachers can delete materials.");
      return;
    }

    try {
      const response = await fetch(`${api}student/material/${id}/`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${jwt}` 
        },
      });

      if (!response.ok) {
        throw new Error("Failed to delete the material.");
      }

      const data = await response.json();
      console.log("Material deleted successfully:", data);
      alert("Material deleted successfully!");
    } catch (error) {
      console.error("Error while deleting the material:", error);
      alert("Failed to delete the material. Please try again.");
    }
  };

  const handleSendQuestion = async () => {
    if (isTeacher) {
      console.error("Teachers cannot ask questions.");
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`${api}features/query/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // the chatbot endpoint now requires login (it was open to anyone)
          'Authorization': `Bearer ${jwt}`
        },
        body: JSON.stringify({
          "fileID": file.id,
          "question": question
        })
      });

      if (!response.ok){
        toast.error("Failed to send question");
        throw new Error('Failed to send question');
      };

      const result = await response.json();
      setResponse(result.detail);

      setQuestionsList([...questionsList, { question, response: result.answer }]);

      setQuestion('');
    } catch (error) {
      console.error('Error:', error);
      setResponse('Failed to get a response. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <motion.div
      key={index}
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
    >
      <Card className="mb-4 overflow-hidden bg-gradient-to-r from-blue-50 to-white dark:from-gray-800 dark:to-gray-700">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="flex-shrink-0 w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center rounded-lg shadow-md">
                <FileIcon className="w-6 h-6" />
              </div>
              <div>
                <p className="text-lg font-semibold text-gray-800 dark:text-gray-200">{file.name}</p>
                <Button 
                  variant="link" 
                  className="p-0 h-auto text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                  asChild
                >
                  <a href={file.file} target="_blank" rel="noopener noreferrer">
                    <Download className="w-4 h-4 mr-1" />
                    Download File
                  </a>
                </Button>
              </div>
            </div>
            <div>
              {isTeacher ? (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-600 hover:bg-red-100 dark:hover:bg-red-900">
                      <XCircle className="w-5 h-5" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Are you sure you want to delete this material?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This action cannot be undone. This will permanently delete the learning material.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={handleDelete} className="bg-red-500 hover:bg-red-600">Delete</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              ) : (
                <Button variant="ghost" size="icon" onClick={handleDialogOpen} className="text-blue-500 hover:text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900">
                  <HelpCircle className="w-5 h-5" />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {!isTeacher && (
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-6xl">
            <DialogHeader>
              <DialogTitle>Ask a Question</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <Textarea
                value={question}
                onChange={handleQuestionChange}
                rows={4}
                placeholder="Type your question here..."
                className="resize-none"
              />
              <AnimatePresence mode="wait">
                {response && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                  >
                    <h3 className="font-semibold mb-2">Response:</h3>
                    <ReactMarkdown className="text-sm text-gray-600 dark:text-gray-300">{response}</ReactMarkdown>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={handleDialogClose}>
                Cancel
              </Button>
              <Button onClick={handleSendQuestion} disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send className="mr-2 h-4 w-4" />
                    Send
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </motion.div>
  );
};

