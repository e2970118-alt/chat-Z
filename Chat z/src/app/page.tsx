'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain, Upload, Link as LinkIcon, FileText, Clock, Trophy, BarChart3,
  ChevronRight, ChevronLeft, CheckCircle, XCircle, Zap,
  Settings2, History, Trash2, RotateCcw, Download, Star,
  Lightbulb, Target, ArrowRight, Sparkles, BookOpen,
  AlertCircle, Loader2, Eye, Timer, Hash,
  GraduationCap, Flame, Crown, Medal, Plus, ThumbsUp,
  Pencil, PenLine, Moon, Sun, Share2, Copy, MessageSquare,
  Gamepad2, Swords, Layers, Tag, Search, Filter, Printer,
  Award, TrendingUp, Calendar, Coffee, Rocket, Heart,
  ZapOff, Shield, BrainCircuit, BookMarked, X, Send, Camera, Image as ImageIcon, ScanText
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Slider } from '@/components/ui/slider';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useGameStore } from '@/lib/store';
import confetti from 'canvas-confetti';

// ==================== TYPES ====================
interface Question {
  id: string;
  questionType: string;
  question: string;
  options: string | null;
  correctAnswer: string;
  explanation: string | null;
  difficulty: string;
  order: number;
}

interface Quiz {
  id: string;
  title: string;
  description: string | null;
  sourceType: string;
  sourceName: string | null;
  content: string;
  difficulty: string;
  numQuestions: number;
  questionTypes: string;
  timeLimit: number | null;
  tags: string;
  isPublic: boolean;
  quizFormat: string;
  createdAt: string;
  questions: Question[];
  attempts?: any[];
  _count?: { questions: number; attempts: number };
}

interface AttemptResult {
  id: string;
  score: number;
  totalPoints: number;
  timeSpent: number;
  xpEarned: number;
  comboMax: number;
  format: string;
  completedAt: string;
  answers: { id: string; userAnswer: string; isCorrect: boolean; timeSpent: number; question: Question; }[];
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

type View = 'dashboard' | 'create' | 'config' | 'taking' | 'results' | 'history' | 'editor' | 'tutor' | 'review' | 'flashcard' | 'survival';

// ==================== UTILITY FUNCTIONS ====================
const formatTime = (seconds: number) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

const getGrade = (score: number, total: number) => {
  const pct = total > 0 ? (score / total) * 100 : 0;
  if (pct >= 90) return { grade: 'A+', label: 'Outstanding!', color: 'text-yellow-500' };
  if (pct >= 80) return { grade: 'A', label: 'Excellent!', color: 'text-emerald-500' };
  if (pct >= 70) return { grade: 'B', label: 'Great job!', color: 'text-blue-500' };
  if (pct >= 60) return { grade: 'C', label: 'Good effort!', color: 'text-orange-500' };
  if (pct >= 50) return { grade: 'D', label: 'Keep practicing!', color: 'text-red-400' };
  return { grade: 'F', label: 'Review needed', color: 'text-red-600' };
};

const fireConfetti = () => {
  confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 }, colors: ['#10b981', '#06b6d4', '#8b5cf6', '#f59e0b'] });
};

const fireSmallConfetti = () => {
  confetti({ particleCount: 30, spread: 50, origin: { y: 0.7 }, colors: ['#10b981', '#06b6d4'] });
};

// ==================== MAIN COMPONENT ====================
export default function Home() {
  const [view, setView] = useState<View>('dashboard');
  const [sourceType, setSourceType] = useState<'text' | 'file' | 'url' | 'image'>('text');
  const [textContent, setTextContent] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [fileContent, setFileContent] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isAnalyzingUrl, setIsAnalyzingUrl] = useState(false);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const [uploadedImages, setUploadedImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [imageContent, setImageContent] = useState('');
  const [currentQuiz, setCurrentQuiz] = useState<Quiz | null>(null);
  const [quizHistory, setQuizHistory] = useState<Quiz[]>([]);
  const [attemptResult, setAttemptResult] = useState<AttemptResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  // Gamification store
  const game = useGameStore();

  // Quiz config
  const [difficulty, setDifficulty] = useState('mixed');
  const [numQuestions, setNumQuestions] = useState([10]);
  const [questionTypes, setQuestionTypes] = useState({ mcq: true, true_false: true, fill_blank: true, short_answer: false });
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [timerPerQuestion, setTimerPerQuestion] = useState([30]);
  const [quizMode, setQuizMode] = useState<'practice' | 'exam'>('practice');
  const [quizFormat, setQuizFormat] = useState<'standard' | 'flashcard' | 'survival'>('standard');
  const [tagsInput, setTagsInput] = useState('');
  const [isPublic, setIsPublic] = useState(false);

  // Quiz taking state
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [showExplanation, setShowExplanation] = useState(false);
  const [quizStartTime, setQuizStartTime] = useState(0);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lives, setLives] = useState(3); // for survival mode
  const [questionTimeSpent, setQuestionTimeSpent] = useState<Record<string, number>>({});
  const [questionStartTime, setQuestionStartTime] = useState(Date.now());

  // AI Tutor
  const [tutorMessages, setTutorMessages] = useState<ChatMessage[]>([]);
  const [tutorInput, setTutorInput] = useState('');
  const [isTutorLoading, setIsTutorLoading] = useState(false);
  const [tutorContext, setTutorContext] = useState<any>(null);

  // Flashcard state
  const [flashcardFlipped, setFlashcardFlipped] = useState(false);
  const [flashcardKnown, setFlashcardKnown] = useState<Set<string>>(new Set());

  // History search/filter
  const [historySearch, setHistorySearch] = useState('');
  const [historyFilter, setHistoryFilter] = useState('all');
  const [historySort, setHistorySort] = useState('newest');

  // Editor state
  const [editedQuestions, setEditedQuestions] = useState<Question[]>([]);

  // Share dialog
  const [shareDialogOpen, setShareDialogOpen] = useState(false);

  // Review mode
  const [reviewQuestions, setReviewQuestions] = useState<any[]>([]);
  const [currentReviewIdx, setCurrentReviewIdx] = useState(0);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Check for shared quiz in URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const quizId = params.get('quiz');
    if (quizId) {
      handleRetakeQuiz(quizId);
    }
  }, []);

  // Dark mode effect
  useEffect(() => {
    document.documentElement.classList.toggle('dark', game.theme === 'dark');
  }, [game.theme]);

  // Font size effect
  useEffect(() => {
    const sizes = { normal: '16px', large: '18px', xlarge: '20px' };
    document.documentElement.style.fontSize = sizes[game.fontSize];
  }, [game.fontSize]);

  // Fetch quiz history
  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch('/api/quizzes');
      const data = await res.json();
      if (data.quizzes) setQuizHistory(data.quizzes);
    } catch (err) {
      console.error('Failed to fetch history:', err);
    }
  }, []);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  // Timer logic
  const handleNextQuestion = useCallback(() => {
    setCurrentQuestionIdx((prevIdx) => prevIdx + 1);
    setShowExplanation(false);
    setQuestionStartTime(Date.now());
    if (timerEnabled && timerPerQuestion[0]) {
      setTimeLeft(timerPerQuestion[0]);
    }
  }, [timerEnabled, timerPerQuestion]);

  useEffect(() => {
    if (view === 'taking' && timerEnabled && timeLeft !== null && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev !== null && prev <= 1) {
            clearInterval(timerRef.current!);
            setTimeout(() => handleNextQuestion(), 0);
            return null;
          }
          return prev !== null ? prev - 1 : null;
        });
      }, 1000);
      return () => { if (timerRef.current) clearInterval(timerRef.current); };
    }
  }, [view, timerEnabled, timeLeft !== null, handleNextQuestion]);

  // Handle file upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFile(file);
    setError(null);
    if (file.size > 10 * 1024 * 1024) { setError('File size must be less than 10MB'); return; }
    try {
      const text = await file.text();
      if (text.trim().length < 20) { setError('Could not extract enough text from this file.'); return; }
      setFileContent(text);
      toast({ title: 'File loaded', description: `${file.name} - ${text.length} characters` });
    } catch {
      setError('Could not read file. Try a text-based file.');
    }
  };

  // Handle image upload
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newImages: File[] = [];
    const newPreviews: string[] = [];

    for (let i = 0; i < Math.min(files.length, 5); i++) {
      const file = files[i];
      if (file.size > 10 * 1024 * 1024) {
        setError(`Image ${file.name} is too large (max 10MB)`);
        continue;
      }
      if (!file.type.startsWith('image/')) {
        setError(`File ${file.name} is not an image`);
        continue;
      }
      newImages.push(file);
      const preview = URL.createObjectURL(file);
      newPreviews.push(preview);
    }

    if (newImages.length === 0) return;

    setUploadedImages((prev) => [...prev, ...newImages]);
    setImagePreviews((prev) => [...prev, ...newPreviews]);
    setError(null);
  };

  // Compress and resize image before sending to API (max 1600px, JPEG quality 0.8)
  const compressImage = (file: File, maxSize: number = 1600, quality: number = 0.8): Promise<File> => {
    return new Promise((resolve) => {
      const img = document.createElement('img');
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        let { width, height } = img;
        // Only resize if image is larger than maxSize
        if (width > maxSize || height > maxSize) {
          if (width > height) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          } else {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => {
              if (blob) {
                const compressedFile = new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' });
                resolve(compressedFile);
              } else {
                resolve(file); // fallback to original
              }
            },
            'image/jpeg',
            quality
          );
        } else {
          resolve(file); // fallback to original
        }
      };
      img.onerror = () => resolve(file); // fallback to original
      img.src = url;
    });
  };

  // Remove an image
  const handleRemoveImage = (index: number) => {
    setUploadedImages((prev) => prev.filter((_, i) => i !== index));
    setImagePreviews((prev) => {
      const url = prev[index];
      if (url) URL.revokeObjectURL(url);
      return prev.filter((_, i) => i !== index);
    });
  };

  // Helper: Convert File to base64 using FileReader (handles large files reliably)
  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        // Remove the data URL prefix (e.g., "data:image/jpeg;base64,")
        const base64 = result.split(',')[1];
        if (base64) {
          resolve(base64);
        } else {
          reject(new Error('Failed to convert file to base64'));
        }
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  };

  // Analyze images with AI Vision
  const handleAnalyzeImages = async () => {
    if (uploadedImages.length === 0) return;
    setIsAnalyzingImage(true);
    setError(null);
    setImageContent('');

    try {
      let allExtractedText = '';

      for (let i = 0; i < uploadedImages.length; i++) {
        const file = uploadedImages[i];

        // Compress image first to reduce payload size
        const compressedFile = await compressImage(file);

        // Convert compressed image to base64 using FileReader (reliable for all sizes)
        const imageBase64 = await fileToBase64(compressedFile);
        const imageFormat = compressedFile.type || 'image/jpeg';

        const res = await fetch('/api/analyze-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64, imageFormat }),
        });

        if (!res.ok) {
          throw new Error(`Server returned ${res.status}`);
        }

        const data = await res.json();
        if (data.error) {
          setError(`Image ${i + 1}: ${data.error}`);
          break;
        }

        if (data.content) {
          allExtractedText += `\n--- Content from Image ${i + 1} ---\n${data.content}\n`;
        }
      }

      if (allExtractedText.trim().length > 0) {
        setImageContent(allExtractedText.trim());
        setTextContent(allExtractedText.trim());
        setSourceType('image');
        toast({
          title: 'Images analyzed!',
          description: `Extracted ${allExtractedText.length} characters from ${uploadedImages.length} image(s)`,
        });
      } else {
        setError('Could not extract text from the images. Try clearer images with more text.');
      }
    } catch (err: any) {
      setError('Failed to analyze images. Please try again with a smaller or clearer image.');
    } finally {
      setIsAnalyzingImage(false);
    }
  };

  // Analyze URL
  const handleAnalyzeUrl = async () => {
    if (!urlInput.trim()) return;
    setIsAnalyzingUrl(true);
    setError(null);
    try {
      const res = await fetch('/api/analyze-url', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: urlInput }) });
      const data = await res.json();
      if (data.error) { setError(data.error); } else {
        setTextContent(data.content);
        setSourceType('url');
        toast({ title: 'URL analyzed!', description: 'Content extracted successfully' });
      }
    } catch { setError('Failed to analyze URL.'); } finally { setIsAnalyzingUrl(false); }
  };

  // Generate quiz
  const handleGenerateQuiz = async () => {
    const content = sourceType === 'text' ? textContent : sourceType === 'file' ? fileContent : sourceType === 'image' ? imageContent : textContent;
    if (!content || content.trim().length < 50) { setError('Please provide at least a paragraph of content.'); return; }
    setIsGenerating(true);
    setError(null);
    const selectedTypes = Object.entries(questionTypes).filter(([, e]) => e).map(([t]) => t).join(',');
    if (!selectedTypes) { setError('Select at least one question type.'); setIsGenerating(false); return; }

    try {
      const res = await fetch('/api/generate-quiz', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content, sourceType,
          sourceName: sourceType === 'file' ? uploadedFile?.name : sourceType === 'url' ? urlInput : sourceType === 'image' ? `${uploadedImages.length} image(s)` : 'Pasted Text',
          difficulty, numQuestions: numQuestions[0], questionTypes: selectedTypes,
          timeLimit: timerEnabled ? timerPerQuestion[0] : null,
          tags: tagsInput, isPublic, quizFormat,
        }),
      });
      const data = await res.json();
      if (data.error) { setError(data.error); } else {
        setCurrentQuiz(data.quiz);
        setCurrentQuestionIdx(0);
        setUserAnswers({});
        setShowExplanation(false);
        setQuizStartTime(Date.now());
        setQuestionStartTime(Date.now());
        setLives(3);
        setFlashcardFlipped(false);
        setFlashcardKnown(new Set());
        if (timerEnabled) setTimeLeft(timerPerQuestion[0]);
        setView(quizFormat === 'flashcard' ? 'flashcard' : quizFormat === 'survival' ? 'survival' : 'taking');
        toast({ title: 'Quiz Generated!', description: `${data.quiz.questions.length} questions ready` });
      }
    } catch { setError('Failed to generate quiz.'); } finally { setIsGenerating(false); }
  };

  // Submit quiz
  const handleSubmitQuiz = async () => {
    if (!currentQuiz) return;
    setIsSubmitting(true);
    const answers = Object.entries(userAnswers).map(([questionId, userAnswer]) => ({
      questionId, userAnswer,
      timeSpent: questionTimeSpent[questionId] || 0,
    }));
    const timeSpent = Math.round((Date.now() - quizStartTime) / 1000);
    try {
      const res = await fetch(`/api/quiz/${currentQuiz.id}/attempt`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers, timeSpent }),
      });
      const data = await res.json();
      if (data.attempt) {
        setAttemptResult(data.attempt);
        const score = data.attempt.score;
        const total = data.attempt.totalPoints;
        const pct = total > 0 ? Math.round((score / total) * 100) : 0;
        // Gamification: XP based on score + combo + time bonus
        const baseXP = score * 10;
        const comboBonus = game.comboMax * 5;
        const timeBonus = timeSpent < total * 15 ? 20 : 0;
        const totalXP = baseXP + comboBonus + timeBonus;
        game.addXP(totalXP);
        game.incrementStreak();
        // Update total quizzes in store
        useGameStore.setState((s) => ({ totalQuizzes: s.totalQuizzes + 1 }));

        if (pct === 100) {
          fireConfetti();
          game.addAchievement({ id: Date.now().toString(), type: 'perfect_score', name: 'Perfectionist', icon: '💎', earnedAt: new Date().toISOString() });
        } else if (pct >= 80) {
          fireSmallConfetti();
        }

        setView('results');
        toast({ title: 'Quiz Complete!', description: `Score: ${score}/${total} | +${totalXP} XP` });
      }
    } catch { setError('Failed to submit quiz.'); } finally { setIsSubmitting(false); }
  };

  // Handle survival mode answer
  const handleSurvivalAnswer = (questionId: string, answer: string, correctAnswer: string) => {
    const isCorrect = answer.trim().toLowerCase() === correctAnswer.trim().toLowerCase();
    setUserAnswers((prev) => ({ ...prev, [questionId]: answer }));

    if (isCorrect) {
      game.incrementCombo();
      game.recordAnswer(true);
      game.addXP(15);
      fireSmallConfetti();
      if (currentQuiz && currentQuestionIdx < currentQuiz.questions.length - 1) {
        setTimeout(() => handleNextQuestion(), 800);
      } else {
        handleSubmitQuiz();
      }
    } else {
      game.resetCombo();
      game.recordAnswer(false);
      setLives((prev) => {
        const newLives = prev - 1;
        if (newLives <= 0) {
          setTimeout(() => handleSubmitQuiz(), 1000);
        } else {
          setTimeout(() => handleNextQuestion(), 800);
        }
        return newLives;
      });
    }
  };

  // Delete quiz
  const handleDeleteQuiz = async (id: string) => {
    try {
      await fetch(`/api/quizzes?id=${id}`, { method: 'DELETE' });
      setQuizHistory((prev) => prev.filter((q) => q.id !== id));
      toast({ title: 'Quiz deleted' });
    } catch { toast({ title: 'Failed to delete quiz', variant: 'destructive' }); }
  };

  // Retake quiz
  const handleRetakeQuiz = async (quizId: string) => {
    try {
      const res = await fetch(`/api/quiz/${quizId}`);
      const data = await res.json();
      if (data.quiz) {
        setCurrentQuiz(data.quiz);
        setCurrentQuestionIdx(0);
        setUserAnswers({});
        setShowExplanation(false);
        setQuizStartTime(Date.now());
        setQuestionStartTime(Date.now());
        setLives(3);
        setFlashcardFlipped(false);
        setFlashcardKnown(new Set());
        if (data.quiz.timeLimit) setTimeLeft(data.quiz.timeLimit); else setTimeLeft(null);
        setView('taking');
      }
    } catch { toast({ title: 'Failed to load quiz', variant: 'destructive' }); }
  };

  // Export quiz
  const handleExportQuiz = () => {
    const quiz = currentQuiz;
    if (!quiz) return;
    let text = `${quiz.title}\n${'='.repeat(50)}\n\n`;
    quiz.questions.forEach((q, i) => {
      text += `Q${i + 1}. ${q.question}\n`;
      if (q.options) { try { JSON.parse(q.options).forEach((opt: string) => { text += `   ${opt}\n`; }); } catch {} }
      text += `   Answer: ${q.correctAnswer}\n`;
      if (q.explanation) text += `   Explanation: ${q.explanation}\n`;
      text += '\n';
    });
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `quiz-${quiz.id}.txt`; a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Quiz exported!' });
  };

  // Print quiz
  const handlePrintQuiz = () => {
    const quiz = currentQuiz;
    if (!quiz) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    let html = `<html><head><title>${quiz.title}</title><style>body{font-family:Arial;padding:40px}h1{color:#10b981}.q{margin:20px 0;padding:15px;border:1px solid #ddd;border-radius:8px}.opt{margin:5px 0 5px 20px}</style></head><body><h1>${quiz.title}</h1><p>${quiz.description || ''}</p>`;
    quiz.questions.forEach((q, i) => {
      html += `<div class="q"><p><strong>Q${i + 1}.</strong> ${q.question}</p>`;
      if (q.options) { try { JSON.parse(q.options).forEach((opt: string) => { html += `<p class="opt">${opt}</p>`; }); } catch {} }
      html += `</div>`;
    });
    html += `</body></html>`;
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.print();
  };

  // Share quiz
  const handleShareQuiz = () => {
    if (!currentQuiz) return;
    const shareUrl = `${window.location.origin}?quiz=${currentQuiz.id}`;
    navigator.clipboard.writeText(shareUrl);
    toast({ title: 'Link copied!', description: 'Share this link with others to take the quiz' });
  };

  // AI Tutor chat
  const handleTutorChat = async (userQuestion?: string) => {
    const question = userQuestion || tutorInput;
    if (!question.trim()) return;
    setIsTutorLoading(true);
    setTutorMessages((prev) => [...prev, { role: 'user', content: question }]);
    setTutorInput('');

    try {
      const res = await fetch('/api/ai-tutor', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: tutorContext?.question,
          userAnswer: tutorContext?.userAnswer,
          correctAnswer: tutorContext?.correctAnswer,
          explanation: tutorContext?.explanation,
          userQuestion: question,
        }),
      });
      const data = await res.json();
      if (data.response) {
        setTutorMessages((prev) => [...prev, { role: 'assistant', content: data.response }]);
      }
    } catch {
      setTutorMessages((prev) => [...prev, { role: 'assistant', content: 'Sorry, I encountered an error. Please try again.' }]);
    } finally { setIsTutorLoading(false); }
  };

  // Open tutor for a specific question
  const openTutor = (question: Question, userAnswer?: string) => {
    setTutorContext({ question: question.question, userAnswer: userAnswer || '', correctAnswer: question.correctAnswer, explanation: question.explanation });
    setTutorMessages([]);
    setTutorInput('');
    setView('tutor');
  };

  // Load review questions
  const loadReviewQuestions = async () => {
    try {
      const res = await fetch('/api/review-quiz');
      const data = await res.json();
      if (data.reviewItems && data.reviewItems.length > 0) {
        setReviewQuestions(data.reviewItems);
        setCurrentReviewIdx(0);
        setView('review');
      } else {
        toast({ title: 'No reviews due', description: 'All questions are up to date! Come back later.' });
      }
    } catch { toast({ title: 'Failed to load reviews', variant: 'destructive' }); }
  };

  // Filtered history
  const filteredHistory = useMemo(() => {
    let filtered = [...quizHistory];
    if (historySearch) {
      const s = historySearch.toLowerCase();
      filtered = filtered.filter((q) => q.title.toLowerCase().includes(s) || (q.tags || '').toLowerCase().includes(s));
    }
    if (historyFilter !== 'all') {
      filtered = filtered.filter((q) => q.difficulty === historyFilter);
    }
    if (historySort === 'newest') filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    else if (historySort === 'oldest') filtered.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    else if (historySort === 'most_attempted') filtered.sort((a, b) => (b._count?.attempts || 0) - (a._count?.attempts || 0));
    return filtered;
  }, [quizHistory, historySearch, historyFilter, historySort]);

  const currentQuestion = currentQuiz?.questions[currentQuestionIdx];
  const answeredCount = Object.keys(userAnswers).length;
  const totalQuestions = currentQuiz?.questions.length || 0;
  const xpPercent = game.xp % 100;

  // ==================== DASHBOARD VIEW ====================
  if (view === 'dashboard') {
    return (
      <div className={`min-h-screen ${game.theme === 'dark' ? 'dark bg-gray-950 text-gray-100' : 'bg-gradient-to-br from-slate-50 via-white to-emerald-50/30'}`}>
        <header className={`border-b ${game.theme === 'dark' ? 'bg-gray-900/80 border-gray-800' : 'bg-white/80'} backdrop-blur-md sticky top-0 z-50`}>
          <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-200">
                <Brain className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">QuizForge Pro</h1>
                <p className="text-xs text-muted-foreground">AI-Powered Quiz Generator</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <TooltipProvider>
                <Tooltip><TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={() => game.setTheme(game.theme === 'dark' ? 'light' : 'dark')}>
                    {game.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  </Button>
                </TooltipTrigger><TooltipContent>Toggle theme</TooltipContent></Tooltip>
              </TooltipProvider>
              <Button variant="ghost" size="sm" onClick={() => { fetchHistory(); setView('history'); }}>
                <History className="w-4 h-4 mr-1" />History
                {quizHistory.length > 0 && <Badge variant="secondary" className="ml-1 text-xs">{quizHistory.length}</Badge>}
              </Button>
            </div>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 py-6">
          {/* Level & XP Bar */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
            <Card className={`border-0 shadow-lg ${game.theme === 'dark' ? 'bg-gray-900 border-gray-800' : ''}`}>
              <CardContent className="pt-6">
                <div className="flex items-center gap-4 mb-3">
                  <div className="w-14 h-14 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white font-bold text-xl shadow-lg">
                    {game.level}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <div>
                        <h3 className="font-bold text-lg">{game.getLevelTitle()}</h3>
                        <p className="text-xs text-muted-foreground">{game.xp} XP total | Streak: {game.streak} days {game.streak >= 7 && '🔥'}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">{game.getXPForNextLevel()} XP to next level</p>
                      </div>
                    </div>
                    <Progress value={xpPercent} className="h-3" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {[
              { label: 'Quizzes Taken', value: game.totalQuizzes, icon: BookOpen, color: 'from-blue-500 to-cyan-500' },
              { label: 'Correct Answers', value: game.totalCorrect, icon: CheckCircle, color: 'from-emerald-500 to-green-500' },
              { label: 'Total Answered', value: game.totalAnswered, icon: Target, color: 'from-purple-500 to-pink-500' },
              { label: 'Best Combo', value: game.comboMax, icon: Zap, color: 'from-amber-500 to-orange-500' },
            ].map((stat, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Card className={`border-0 shadow-md ${game.theme === 'dark' ? 'bg-gray-900' : ''}`}>
                  <CardContent className="pt-4 pb-4">
                    <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${stat.color} flex items-center justify-center mb-2`}>
                      <stat.icon className="w-5 h-5 text-white" />
                    </div>
                    <p className="text-2xl font-bold">{stat.value}</p>
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>

          {/* Quick Actions + Achievements */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            {/* Quick Actions */}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="md:col-span-2">
              <Card className={`border-0 shadow-lg h-full ${game.theme === 'dark' ? 'bg-gray-900' : ''}`}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center gap-2"><Rocket className="w-5 h-5 text-emerald-500" /> Quick Actions</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {[
                    { label: 'New Quiz', icon: Plus, color: 'from-emerald-500 to-teal-600', action: () => { setSourceType('text'); setView('create'); } },
                    { label: 'From URL', icon: LinkIcon, color: 'from-cyan-500 to-blue-500', action: () => { setSourceType('url'); setView('create'); } },
                    { label: 'Flashcard Mode', icon: Layers, color: 'from-purple-500 to-pink-500', action: () => { setQuizFormat('flashcard'); setView('create'); } },
                    { label: 'Survival Mode', icon: Swords, color: 'from-red-500 to-orange-500', action: () => { setQuizFormat('survival'); setView('create'); } },
                    { label: 'Review Due', icon: BookMarked, color: 'from-blue-500 to-cyan-500', action: loadReviewQuestions },
                    { label: 'History', icon: History, color: 'from-amber-500 to-yellow-500', action: () => { fetchHistory(); setView('history'); } },
                  ].map((action, i) => (
                    <Button key={i} variant="outline" className={`h-auto py-4 flex flex-col gap-2 ${game.theme === 'dark' ? 'border-gray-700 hover:bg-gray-800' : ''}`}
                      onClick={action.action}>
                      <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${action.color} flex items-center justify-center`}>
                        <action.icon className="w-5 h-5 text-white" />
                      </div>
                      <span className="text-xs font-medium">{action.label}</span>
                    </Button>
                  ))}
                </CardContent>
              </Card>
            </motion.div>

            {/* Achievements */}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
              <Card className={`border-0 shadow-lg h-full ${game.theme === 'dark' ? 'bg-gray-900' : ''}`}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center gap-2"><Award className="w-5 h-5 text-amber-500" /> Achievements</CardTitle>
                </CardHeader>
                <CardContent>
                  {game.achievements.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">Complete quizzes to earn achievements!</p>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {game.achievements.map((a, i) => (
                        <div key={i} className="flex items-center gap-2 p-2 rounded-lg bg-amber-50 dark:bg-amber-900/20">
                          <span className="text-xl">{a.icon}</span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium truncate">{a.name}</p>
                            <p className="text-xs text-muted-foreground">{new Date(a.earnedAt).toLocaleDateString()}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          </div>

          {/* Feature Cards */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            {[
              { icon: FileText, title: 'Smart Analysis', desc: 'AI understands context and generates thought-provoking questions', color: 'from-blue-500 to-cyan-500' },
              { icon: Camera, title: 'Image Reading', desc: 'Upload handwritten or typed images — AI reads and extracts text', color: 'from-rose-500 to-pink-500' },
              { icon: Gamepad2, title: 'Multiple Modes', desc: 'Standard, Flashcard, Survival, and Timed quiz formats', color: 'from-amber-500 to-orange-500' },
              { icon: BarChart3, title: 'Deep Analytics', desc: 'Score breakdowns, XP tracking, and spaced repetition', color: 'from-purple-500 to-violet-500' },
            ].map((feature, i) => (
              <Card key={i} className={`border-0 shadow-md hover:shadow-lg transition-shadow ${game.theme === 'dark' ? 'bg-gray-900' : ''}`}>
                <CardContent className="pt-6">
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${feature.color} flex items-center justify-center mb-4 shadow-lg`}>
                    <feature.icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="font-semibold text-lg mb-1">{feature.title}</h3>
                  <p className="text-sm text-muted-foreground">{feature.desc}</p>
                </CardContent>
              </Card>
            ))}
          </motion.div>

          {/* Font Size Setting */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
            <Card className={`border-0 shadow-md ${game.theme === 'dark' ? 'bg-gray-900' : ''}`}>
              <CardContent className="pt-4 pb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Coffee className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm font-medium">Accessibility: Font Size</span>
                </div>
                <div className="flex gap-2">
                  {(['normal', 'large', 'xlarge'] as const).map((size) => (
                    <Button key={size} size="sm" variant={game.fontSize === size ? 'default' : 'outline'}
                      onClick={() => game.setFontSize(size)} className="text-xs capitalize">
                      {size === 'normal' ? 'A' : size === 'large' ? 'A+' : 'A++'}
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </main>
      </div>
    );
  }

  // ==================== CREATE VIEW ====================
  if (view === 'create') {
    return (
      <div className={`min-h-screen ${game.theme === 'dark' ? 'dark bg-gray-950 text-gray-100' : 'bg-gradient-to-br from-slate-50 via-white to-emerald-50/30'}`}>
        <header className={`border-b ${game.theme === 'dark' ? 'bg-gray-900/80 border-gray-800' : 'bg-white/80'} backdrop-blur-md sticky top-0 z-50`}>
          <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="sm" onClick={() => setView('dashboard')}><ChevronLeft className="w-4 h-4 mr-1" />Back</Button>
              <Separator orientation="vertical" className="h-6" />
              <BookOpen className="w-5 h-5 text-emerald-600" />
              <h1 className="font-semibold">Input Your Content</h1>
            </div>
            <Button variant="ghost" size="icon" onClick={() => game.setTheme(game.theme === 'dark' ? 'light' : 'dark')}>
              {game.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 py-8">
          {/* Hero */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-8">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 mb-4">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span className="text-sm font-medium text-emerald-700">Powered by Advanced AI</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-bold mb-3">
              Transform Any Content Into
              <span className="bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent"> Pro-Level Quizzes</span>
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto">Upload documents, paste text, or share a URL — our AI generates intelligent quizzes with multiple formats and deep analytics.</p>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
            <Card className={`border-0 shadow-xl ${game.theme === 'dark' ? 'bg-gray-900' : ''}`}>
              <CardContent className="pt-6">
                <Tabs value={sourceType} onValueChange={(v) => { setSourceType(v as any); setError(null); }}>
                  <TabsList className="grid w-full grid-cols-4 mb-6">
                    <TabsTrigger value="text" className="flex items-center gap-1"><FileText className="w-4 h-4" /><span className="hidden sm:inline">Text</span></TabsTrigger>
                    <TabsTrigger value="file" className="flex items-center gap-1"><Upload className="w-4 h-4" /><span className="hidden sm:inline">File</span></TabsTrigger>
                    <TabsTrigger value="image" className="flex items-center gap-1"><Camera className="w-4 h-4" /><span className="hidden sm:inline">Image</span></TabsTrigger>
                    <TabsTrigger value="url" className="flex items-center gap-1"><LinkIcon className="w-4 h-4" /><span className="hidden sm:inline">URL</span></TabsTrigger>
                  </TabsList>

                  <TabsContent value="text" className="space-y-4">
                    <Label>Paste your content below</Label>
                    <Textarea placeholder="Paste any text content here — articles, notes, study material, documentation..." value={textContent} onChange={(e) => { setTextContent(e.target.value); setError(null); }} className="min-h-[200px] resize-y" />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Minimum 50 characters</span>
                      <span className={textContent.length < 50 ? 'text-red-500' : 'text-emerald-600'}>{textContent.length} characters</span>
                    </div>
                  </TabsContent>

                  <TabsContent value="file" className="space-y-4">
                    <Label>Upload a document</Label>
                    <div className="border-2 border-dashed rounded-xl p-8 text-center hover:border-emerald-400 hover:bg-emerald-50/50 transition-colors cursor-pointer" onClick={() => document.getElementById('file-input')?.click()}>
                      <Upload className="w-12 h-12 mx-auto mb-3 text-muted-foreground" />
                      <p className="font-medium">Click to upload or drag & drop</p>
                      <p className="text-sm text-muted-foreground mt-1">TXT, MD, CSV, JSON, HTML, PDF, DOCX (max 10MB)</p>
                      <input id="file-input" type="file" className="hidden" accept=".txt,.md,.csv,.json,.html,.htm,.xml,.log,.pdf,.docx,.doc" onChange={handleFileUpload} />
                    </div>
                    {uploadedFile && (
                      <div className="flex items-center gap-2 p-3 bg-emerald-50 rounded-lg">
                        <FileText className="w-5 h-5 text-emerald-600" />
                        <div className="flex-1 min-w-0"><p className="text-sm font-medium truncate">{uploadedFile.name}</p><p className="text-xs text-muted-foreground">{fileContent.length} chars extracted</p></div>
                        <Button variant="ghost" size="sm" onClick={() => { setUploadedFile(null); setFileContent(''); }}><XCircle className="w-4 h-4" /></Button>
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="image" className="space-y-4">
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2"><ScanText className="w-4 h-4" /> Upload Images — Handwritten or Typed</Label>
                      <p className="text-xs text-muted-foreground">Our AI reads both <strong>handwritten notes</strong> and <strong>computer-typed text</strong> from images. Upload photos of textbooks, lecture slides, whiteboard notes, or any study material.</p>
                      <div className="border-2 border-dashed rounded-xl p-6 text-center hover:border-emerald-400 hover:bg-emerald-50/50 dark:hover:bg-emerald-900/10 transition-colors cursor-pointer"
                        onClick={() => document.getElementById('image-input')?.click()}>
                        <Camera className="w-10 h-10 mx-auto mb-2 text-muted-foreground" />
                        <p className="font-medium">Click to upload images</p>
                        <p className="text-sm text-muted-foreground mt-1">JPG, PNG, GIF, WebP, BMP, HEIC — up to 5 images, 10MB each</p>
                        <input id="image-input" type="file" className="hidden" accept="image/*" multiple onChange={handleImageUpload} />
                      </div>
                    </div>

                    {/* Image Previews */}
                    {uploadedImages.length > 0 && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium">{uploadedImages.length} image(s) selected</p>
                          <Button size="sm" onClick={handleAnalyzeImages} disabled={isAnalyzingImage}
                            className="bg-gradient-to-r from-emerald-500 to-teal-600">
                            {isAnalyzingImage ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Reading Images...</> : <><ScanText className="w-4 h-4 mr-2" />Analyze with AI</>}
                          </Button>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                          {imagePreviews.map((preview, idx) => (
                            <div key={idx} className="relative group rounded-xl overflow-hidden border-2 border-gray-200 dark:border-gray-700">
                              <img src={preview} alt={`Uploaded ${idx + 1}`} className="w-full h-32 object-cover" />
                              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <Button variant="destructive" size="sm" onClick={() => handleRemoveImage(idx)}>
                                  <X className="w-4 h-4" />
                                </Button>
                              </div>
                              <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs px-2 py-1">
                                {uploadedImages[idx]?.name?.slice(0, 20)}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Extracted Content Preview */}
                    {imageContent && sourceType === 'image' && (
                      <div className="space-y-2">
                        <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Content extracted from images!</p>
                            <p className="text-xs text-muted-foreground">{imageContent.length} characters ready for quiz generation</p>
                          </div>
                          <CheckCircle className="w-5 h-5 text-emerald-500" />
                        </div>
                        <details className="group">
                          <summary className="text-xs text-muted-foreground cursor-pointer hover:text-foreground">Preview extracted text</summary>
                          <div className="mt-2 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg max-h-48 overflow-y-auto">
                            <pre className="text-xs whitespace-pre-wrap">{imageContent.slice(0, 1000)}{imageContent.length > 1000 ? '...' : ''}</pre>
                          </div>
                        </details>
                      </div>
                    )}

                    {isAnalyzingImage && (
                      <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
                        <div className="flex items-center gap-3">
                          <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                          <div>
                            <p className="font-medium text-blue-700 dark:text-blue-400">AI is reading your images...</p>
                            <p className="text-xs text-muted-foreground">Analyzing handwritten/typed text with Vision AI</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="url" className="space-y-4">
                    <Label>Enter a webpage URL</Label>
                    <div className="flex gap-2">
                      <Input placeholder="https://example.com/article" value={urlInput} onChange={(e) => { setUrlInput(e.target.value); setError(null); }} onKeyDown={(e) => { if (e.key === 'Enter') handleAnalyzeUrl(); }} />
                      <Button onClick={handleAnalyzeUrl} disabled={isAnalyzingUrl || !urlInput.trim()} className="bg-gradient-to-r from-emerald-500 to-teal-600 shrink-0">
                        {isAnalyzingUrl ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                        <span className="ml-2 hidden sm:inline">Analyze</span>
                      </Button>
                    </div>
                    {textContent && sourceType === 'url' && (
                      <div className="p-3 bg-emerald-50 rounded-lg"><p className="text-sm font-medium text-emerald-700">Content extracted!</p><p className="text-xs text-muted-foreground">{textContent.length} characters ready</p></div>
                    )}
                  </TabsContent>
                </Tabs>

                {error && (
                  <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
                    <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" /><p className="text-sm text-red-700">{error}</p>
                  </motion.div>
                )}

                {/* Tags and Format Selection */}
                <div className="mt-6 space-y-4">
                  <Separator />
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2"><Tag className="w-4 h-4" /> Tags</Label>
                      <Input placeholder="science, biology, chapter5" value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2"><Layers className="w-4 h-4" /> Quiz Format</Label>
                      <div className="grid grid-cols-3 gap-2">
                        {(['standard', 'flashcard', 'survival'] as const).map((f) => (
                          <Button key={f} size="sm" variant={quizFormat === f ? 'default' : 'outline'} onClick={() => setQuizFormat(f)} className="text-xs capitalize">
                            {f === 'standard' ? '📝 Standard' : f === 'flashcard' ? '🃏 Flashcard' : '⚔️ Survival'}
                          </Button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2"><Share2 className="w-4 h-4" /> Public Quiz</Label>
                      <div className="flex items-center gap-2">
                        <Switch checked={isPublic} onCheckedChange={setIsPublic} />
                        <span className="text-sm text-muted-foreground">{isPublic ? 'Anyone with link' : 'Private'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
              <CardFooter className="border-t pt-6">
                <div className="flex justify-between w-full items-center">
                  <Button variant="ghost" onClick={() => setView('dashboard')}><ChevronLeft className="w-4 h-4 mr-1" />Dashboard</Button>
                  <Button onClick={() => setView('config')}
                    disabled={(sourceType === 'text' && textContent.length < 50) || (sourceType === 'file' && !fileContent) || (sourceType === 'url' && !textContent) || (sourceType === 'image' && !imageContent)}
                    className="bg-gradient-to-r from-emerald-500 to-teal-600">
                    Configure Quiz <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </div>
              </CardFooter>
            </Card>
          </motion.div>
        </main>
      </div>
    );
  }

  // ==================== CONFIG VIEW ====================
  if (view === 'config') {
    return (
      <div className={`min-h-screen ${game.theme === 'dark' ? 'dark bg-gray-950 text-gray-100' : 'bg-gradient-to-br from-slate-50 via-white to-emerald-50/30'}`}>
        <header className={`border-b ${game.theme === 'dark' ? 'bg-gray-900/80 border-gray-800' : 'bg-white/80'} backdrop-blur-md sticky top-0 z-50`}>
          <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setView('create')}><ChevronLeft className="w-4 h-4 mr-1" />Back</Button>
            <Separator orientation="vertical" className="h-6" />
            <Settings2 className="w-5 h-5 text-emerald-600" />
            <h1 className="font-semibold">Quiz Configuration</h1>
          </div>
        </header>

        <main className="max-w-4xl mx-auto px-4 py-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <Card className={`border-0 shadow-xl ${game.theme === 'dark' ? 'bg-gray-900' : ''}`}>
              <CardHeader><CardTitle>Customize Your Quiz</CardTitle><CardDescription>Fine-tune settings for the best experience</CardDescription></CardHeader>
              <CardContent className="space-y-8">
                {/* Difficulty */}
                <div className="space-y-3">
                  <Label className="text-base font-semibold flex items-center gap-2"><Target className="w-5 h-5 text-orange-500" /> Difficulty Level</Label>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {[{ value: 'easy', label: 'Easy', desc: 'Basic recall', icon: '🌱' }, { value: 'medium', label: 'Medium', desc: 'Understanding', icon: '🌿' }, { value: 'hard', label: 'Hard', desc: 'Deep analysis', icon: '🔥' }, { value: 'mixed', label: 'Mixed', desc: 'All levels', icon: '🎯' }].map((d) => (
                      <button key={d.value} onClick={() => setDifficulty(d.value)}
                        className={`p-4 rounded-xl border-2 transition-all text-left ${difficulty === d.value ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 shadow-md' : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'}`}>
                        <span className="text-2xl">{d.icon}</span><p className="font-semibold mt-1">{d.label}</p><p className="text-xs text-muted-foreground">{d.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>
                <Separator />
                {/* Number of Questions */}
                <div className="space-y-3">
                  <Label className="text-base font-semibold flex items-center gap-2"><Hash className="w-5 h-5 text-blue-500" /> Questions: {numQuestions[0]}</Label>
                  <Slider value={numQuestions} onValueChange={setNumQuestions} min={3} max={30} step={1} className="w-full" />
                  <div className="flex justify-between text-xs text-muted-foreground"><span>3</span><span>30</span></div>
                </div>
                <Separator />
                {/* Question Types */}
                <div className="space-y-3">
                  <Label className="text-base font-semibold flex items-center gap-2"><Lightbulb className="w-5 h-5 text-amber-500" /> Question Types</Label>
                  <div className="grid grid-cols-2 gap-3">
                    {[{ key: 'mcq', label: 'Multiple Choice', desc: '4 options, one correct', icon: CheckCircle }, { key: 'true_false', label: 'True / False', desc: 'Binary choice', icon: Target }, { key: 'fill_blank', label: 'Fill in Blank', desc: 'Complete the word', icon: Pencil }, { key: 'short_answer', label: 'Short Answer', desc: 'Brief response', icon: PenLine }].map((qt) => (
                      <button key={qt.key} onClick={() => setQuestionTypes((prev) => ({ ...prev, [qt.key]: !prev[qt.key as keyof typeof prev] }))}
                        className={`p-4 rounded-xl border-2 transition-all text-left flex items-center gap-3 ${questionTypes[qt.key as keyof typeof questionTypes] ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 shadow-md' : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'}`}>
                        <qt.icon className={`w-6 h-6 ${questionTypes[qt.key as keyof typeof questionTypes] ? 'text-emerald-600' : 'text-gray-400'}`} />
                        <div><p className="font-semibold text-sm">{qt.label}</p><p className="text-xs text-muted-foreground">{qt.desc}</p></div>
                      </button>
                    ))}
                  </div>
                </div>
                <Separator />
                {/* Timer */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-semibold flex items-center gap-2"><Timer className="w-5 h-5 text-red-500" /> Timer Per Question</Label>
                    <Switch checked={timerEnabled} onCheckedChange={setTimerEnabled} />
                  </div>
                  {timerEnabled && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="space-y-2">
                      <Slider value={timerPerQuestion} onValueChange={setTimerPerQuestion} min={10} max={120} step={5} />
                      <div className="flex justify-between text-xs text-muted-foreground"><span>10s</span><span className="font-semibold text-red-600">{timerPerQuestion[0]}s</span><span>120s</span></div>
                    </motion.div>
                  )}
                </div>
                <Separator />
                {/* Quiz Mode */}
                <div className="space-y-3">
                  <Label className="text-base font-semibold flex items-center gap-2"><GraduationCap className="w-5 h-5 text-indigo-500" /> Quiz Mode</Label>
                  <div className="grid grid-cols-2 gap-3">
                    <button onClick={() => setQuizMode('practice')} className={`p-4 rounded-xl border-2 transition-all text-left ${quizMode === 'practice' ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 shadow-md' : 'border-gray-200 dark:border-gray-700'}`}>
                      <Lightbulb className="w-6 h-6 text-emerald-600 mb-2" /><p className="font-semibold">Practice Mode</p><p className="text-xs text-muted-foreground">See explanations after each question</p>
                    </button>
                    <button onClick={() => setQuizMode('exam')} className={`p-4 rounded-xl border-2 transition-all text-left ${quizMode === 'exam' ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 shadow-md' : 'border-gray-200 dark:border-gray-700'}`}>
                      <Flame className="w-6 h-6 text-red-500 mb-2" /><p className="font-semibold">Exam Mode</p><p className="text-xs text-muted-foreground">Submit all answers at the end</p>
                    </button>
                  </div>
                </div>
              </CardContent>
              <CardFooter className="border-t pt-6">
                <div className="flex justify-between w-full">
                  <Button variant="outline" onClick={() => setView('create')}><ChevronLeft className="w-4 h-4 mr-1" />Back</Button>
                  <Button onClick={handleGenerateQuiz} disabled={isGenerating} className="bg-gradient-to-r from-emerald-500 to-teal-600 min-w-[200px]">
                    {isGenerating ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Generating...</> : <><Sparkles className="w-4 h-4 mr-2" />Generate Quiz ({numQuestions[0]} Qs)</>}
                  </Button>
                </div>
              </CardFooter>
            </Card>
          </motion.div>
        </main>
      </div>
    );
  }

  // ==================== QUIZ TAKING VIEW (Standard) ====================
  if (view === 'taking' && currentQuiz && currentQuestion) {
    const options = currentQuestion.options ? JSON.parse(currentQuestion.options) : [];
    const isAnswered = !!userAnswers[currentQuestion.id];
    const userAnswer = userAnswers[currentQuestion.id] || '';
    const isCorrect = userAnswer.trim().toLowerCase() === currentQuestion.correctAnswer.trim().toLowerCase();

    return (
      <div className={`min-h-screen ${game.theme === 'dark' ? 'dark bg-gray-950 text-gray-100' : 'bg-gradient-to-br from-slate-50 via-white to-emerald-50/30'}`}>
        <header className={`border-b ${game.theme === 'dark' ? 'bg-gray-900/80 border-gray-800' : 'bg-white/80'} backdrop-blur-md sticky top-0 z-50`}>
          <div className="max-w-4xl mx-auto px-4 py-3">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2"><Brain className="w-5 h-5 text-emerald-600" /><h1 className="font-semibold text-sm truncate max-w-[200px]">{currentQuiz.title}</h1></div>
              <div className="flex items-center gap-3">
                {timerEnabled && timeLeft !== null && (
                  <Badge variant={timeLeft <= 10 ? 'destructive' : 'secondary'} className={`font-mono ${timeLeft <= 10 ? 'animate-pulse' : ''}`}>
                    <Timer className="w-3 h-3 mr-1" />{formatTime(timeLeft)}
                  </Badge>
                )}
                {game.combo > 1 && <Badge className="bg-amber-100 text-amber-700"><Zap className="w-3 h-3 mr-1" />{game.combo}x Combo!</Badge>}
                <Badge variant="outline">{answeredCount}/{totalQuestions}</Badge>
              </div>
            </div>
            <Progress value={((currentQuestionIdx + 1) / totalQuestions) * 100} className="h-2" />
          </div>
        </header>

        <main className="max-w-4xl mx-auto px-4 py-6">
          <motion.div key={currentQuestionIdx} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2 }}>
            <Card className={`border-0 shadow-xl mb-6 ${game.theme === 'dark' ? 'bg-gray-900' : ''}`}>
              <CardHeader>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="secondary" className="text-xs">Q{currentQuestionIdx + 1}/{totalQuestions}</Badge>
                  <Badge className={`text-xs ${currentQuestion.difficulty === 'easy' ? 'bg-green-100 text-green-700' : currentQuestion.difficulty === 'hard' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>{currentQuestion.difficulty}</Badge>
                  <Badge variant="outline" className="text-xs">{currentQuestion.questionType === 'mcq' ? 'MCQ' : currentQuestion.questionType === 'true_false' ? 'T/F' : currentQuestion.questionType === 'fill_blank' ? 'Fill Blank' : 'Short Answer'}</Badge>
                </div>
                <CardTitle className="text-xl mt-3 leading-relaxed">{currentQuestion.question}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* MCQ */}
                {currentQuestion.questionType === 'mcq' && options.length > 0 && (
                  <RadioGroup value={userAnswer} onValueChange={(val) => {
                    setUserAnswers((prev) => ({ ...prev, [currentQuestion.id]: val }));
                    const timeSpent = Math.round((Date.now() - questionStartTime) / 1000);
                    setQuestionTimeSpent((prev) => ({ ...prev, [currentQuestion.id]: timeSpent }));
                    const isRight = val.trim().toLowerCase() === currentQuestion.correctAnswer.trim().toLowerCase();
                    if (isRight) { game.incrementCombo(); game.recordAnswer(true); game.addXP(10); if (quizMode === 'practice') fireSmallConfetti(); }
                    else { game.resetCombo(); game.recordAnswer(false); }
                    if (quizMode === 'practice') setShowExplanation(true);
                  }} className="space-y-3">
                    {options.map((option: string, idx: number) => {
                      const isSelected = userAnswer === option;
                      const showCorrect = quizMode === 'practice' && showExplanation && isAnswered;
                      const isCorrectOption = option.trim().toLowerCase() === currentQuestion.correctAnswer.trim().toLowerCase();
                      return (
                        <motion.div key={idx} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05 }}>
                          <label className={`flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${isSelected ? showCorrect && !isCorrectOption ? 'border-red-300 bg-red-50 dark:bg-red-900/20' : 'border-emerald-400 bg-emerald-50 dark:bg-emerald-900/20' : showCorrect && isCorrectOption ? 'border-green-400 bg-green-50 dark:bg-green-900/20' : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'}`}>
                            <RadioGroupItem value={option} id={`opt-${idx}`} />
                            <span className="flex-1 text-sm">{option}</span>
                            {showCorrect && isCorrectOption && <CheckCircle className="w-5 h-5 text-green-500" />}
                            {showCorrect && isSelected && !isCorrectOption && <XCircle className="w-5 h-5 text-red-500" />}
                          </label>
                        </motion.div>
                      );
                    })}
                  </RadioGroup>
                )}
                {/* True/False */}
                {currentQuestion.questionType === 'true_false' && (
                  <RadioGroup value={userAnswer} onValueChange={(val) => {
                    setUserAnswers((prev) => ({ ...prev, [currentQuestion.id]: val }));
                    const isRight = val === currentQuestion.correctAnswer;
                    if (isRight) { game.incrementCombo(); game.recordAnswer(true); game.addXP(10); } else { game.resetCombo(); game.recordAnswer(false); }
                    if (quizMode === 'practice') setShowExplanation(true);
                  }} className="space-y-3">
                    {['True', 'False'].map((option) => {
                      const isSelected = userAnswer === option;
                      const showCorrect = quizMode === 'practice' && showExplanation && isAnswered;
                      const isCorrectOption = option === currentQuestion.correctAnswer;
                      return (
                        <label key={option} className={`flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${isSelected ? showCorrect && !isCorrectOption ? 'border-red-300 bg-red-50 dark:bg-red-900/20' : 'border-emerald-400 bg-emerald-50 dark:bg-emerald-900/20' : showCorrect && isCorrectOption ? 'border-green-400 bg-green-50 dark:bg-green-900/20' : 'border-gray-200 dark:border-gray-700'}`}>
                          <RadioGroupItem value={option} id={`opt-${option}`} /><span className="text-sm font-medium">{option}</span>
                          {showCorrect && isCorrectOption && <CheckCircle className="w-5 h-5 text-green-500 ml-auto" />}
                          {showCorrect && isSelected && !isCorrectOption && <XCircle className="w-5 h-5 text-red-500 ml-auto" />}
                        </label>
                      );
                    })}
                  </RadioGroup>
                )}
                {/* Fill in blank */}
                {currentQuestion.questionType === 'fill_blank' && (
                  <div className="space-y-3">
                    <Input placeholder="Type your answer..." value={userAnswer} onChange={(e) => setUserAnswers((prev) => ({ ...prev, [currentQuestion.id]: e.target.value }))}
                      onBlur={() => { if (userAnswer && quizMode === 'practice') setShowExplanation(true); }} className="text-base" />
                    {quizMode === 'practice' && showExplanation && isAnswered && (
                      <div className={`p-3 rounded-lg text-sm ${isCorrect ? 'bg-green-50 text-green-700 dark:bg-green-900/20' : 'bg-red-50 text-red-700 dark:bg-red-900/20'}`}>
                        {isCorrect ? <span className="flex items-center gap-2"><CheckCircle className="w-4 h-4" />Correct!</span> : <span className="flex items-center gap-2"><XCircle className="w-4 h-4" />Answer: <strong>{currentQuestion.correctAnswer}</strong></span>}
                      </div>
                    )}
                  </div>
                )}
                {/* Short Answer */}
                {currentQuestion.questionType === 'short_answer' && (
                  <div className="space-y-3">
                    <Textarea placeholder="Write your answer..." value={userAnswer} onChange={(e) => setUserAnswers((prev) => ({ ...prev, [currentQuestion.id]: e.target.value }))} className="min-h-[100px]" />
                    {quizMode === 'practice' && showExplanation && isAnswered && (
                      <div className="p-3 bg-blue-50 rounded-lg text-sm text-blue-700 dark:bg-blue-900/20"><span className="font-medium">Model Answer:</span> {currentQuestion.correctAnswer}</div>
                    )}
                    {quizMode === 'practice' && !showExplanation && isAnswered && (
                      <Button variant="outline" size="sm" onClick={() => setShowExplanation(true)}><Eye className="w-4 h-4 mr-1" />Show Answer</Button>
                    )}
                  </div>
                )}
                {/* Explanation */}
                {quizMode === 'practice' && showExplanation && isAnswered && currentQuestion.explanation && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="p-4 rounded-xl bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 dark:from-blue-900/20 dark:to-indigo-900/20 dark:border-blue-800">
                    <div className="flex items-start gap-2">
                      <Lightbulb className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
                      <div><p className="font-semibold text-sm text-blue-700 mb-1">Explanation</p><p className="text-sm text-blue-800 dark:text-blue-300">{currentQuestion.explanation}</p></div>
                    </div>
                  </motion.div>
                )}
                {/* Ask AI Tutor button */}
                {isAnswered && (
                  <Button variant="outline" size="sm" onClick={() => openTutor(currentQuestion, userAnswer)} className="text-xs">
                    <MessageSquare className="w-3 h-3 mr-1" />Ask AI Tutor about this question
                  </Button>
                )}
              </CardContent>
              <CardFooter className="border-t pt-4 flex justify-between">
                <Button variant="outline" onClick={() => { setCurrentQuestionIdx((prev) => Math.max(0, prev - 1)); setShowExplanation(false); setQuestionStartTime(Date.now()); }} disabled={currentQuestionIdx === 0}>
                  <ChevronLeft className="w-4 h-4 mr-1" />Previous
                </Button>
                {currentQuestionIdx === totalQuestions - 1 ? (
                  <Button onClick={handleSubmitQuiz} disabled={isSubmitting} className="bg-gradient-to-r from-emerald-500 to-teal-600">
                    {isSubmitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Submitting...</> : <><Trophy className="w-4 h-4 mr-2" />Submit Quiz</>}
                  </Button>
                ) : (
                  <Button onClick={handleNextQuestion} className="bg-gradient-to-r from-emerald-500 to-teal-600">Next<ChevronRight className="w-4 h-4 ml-1" /></Button>
                )}
              </CardFooter>
            </Card>
            {/* Question Navigator */}
            <Card className={`border-0 shadow-lg ${game.theme === 'dark' ? 'bg-gray-900' : ''}`}>
              <CardContent className="pt-4">
                <p className="text-sm font-medium mb-3">Question Navigator</p>
                <div className="flex flex-wrap gap-2">
                  {currentQuiz.questions.map((q, idx) => (
                    <TooltipProvider key={q.id}>
                      <Tooltip><TooltipTrigger asChild>
                        <button onClick={() => { setCurrentQuestionIdx(idx); setShowExplanation(false); setQuestionStartTime(Date.now()); }}
                          className={`w-10 h-10 rounded-lg text-sm font-medium transition-all ${idx === currentQuestionIdx ? 'bg-emerald-500 text-white shadow-md' : userAnswers[q.id] ? 'bg-emerald-100 text-emerald-700 border border-emerald-300 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-gray-100 text-gray-500 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-400'}`}>
                          {idx + 1}
                        </button>
                      </TooltipTrigger><TooltipContent>{userAnswers[q.id] ? 'Answered' : 'Not answered'}</TooltipContent></Tooltip>
                    </TooltipProvider>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </main>
      </div>
    );
  }

  // ==================== FLASHCARD MODE ====================
  if (view === 'flashcard' && currentQuiz) {
    const currentQ = currentQuiz.questions[currentQuestionIdx];
    const isKnown = flashcardKnown.has(currentQ?.id);

    return (
      <div className={`min-h-screen ${game.theme === 'dark' ? 'dark bg-gray-950 text-gray-100' : 'bg-gradient-to-br from-slate-50 via-white to-purple-50/30'}`}>
        <header className={`border-b ${game.theme === 'dark' ? 'bg-gray-900/80 border-gray-800' : 'bg-white/80'} backdrop-blur-md sticky top-0 z-50`}>
          <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2"><Layers className="w-5 h-5 text-purple-600" /><h1 className="font-semibold">Flashcard Mode</h1></div>
            <div className="flex items-center gap-2">
              <Badge variant="outline">{currentQuestionIdx + 1}/{totalQuestions}</Badge>
              <Badge className="bg-green-100 text-green-700"><CheckCircle className="w-3 h-3 mr-1" />{flashcardKnown.size} known</Badge>
            </div>
          </div>
        </header>
        <main className="max-w-2xl mx-auto px-4 py-8">
          <Progress value={((currentQuestionIdx + 1) / totalQuestions) * 100} className="h-2 mb-6" />
          <motion.div key={currentQuestionIdx} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
            <div className={`min-h-[400px] rounded-2xl shadow-xl cursor-pointer flex flex-col items-center justify-center p-8 transition-all duration-300 ${flashcardFlipped ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white' : game.theme === 'dark' ? 'bg-gray-900' : 'bg-white'}`}
              onClick={() => setFlashcardFlipped(!flashcardFlipped)}>
              {!flashcardFlipped ? (
                <>
                  <p className="text-sm text-muted-foreground mb-4">Click to reveal answer</p>
                  <h2 className="text-2xl font-bold text-center leading-relaxed">{currentQ?.question}</h2>
                  <Badge className="mt-4">{currentQ?.difficulty}</Badge>
                </>
              ) : (
                <>
                  <CheckCircle className="w-10 h-10 mb-4" />
                  <h2 className="text-2xl font-bold text-center mb-4">{currentQ?.correctAnswer}</h2>
                  {currentQ?.explanation && <p className="text-center text-emerald-100 text-sm max-w-md">{currentQ.explanation}</p>}
                </>
              )}
            </div>
          </motion.div>
          <div className="flex justify-center gap-4 mt-6">
            <Button variant="outline" size="lg" className="border-red-300 text-red-600 hover:bg-red-50"
              onClick={() => { setFlashcardFlipped(false); if (currentQuestionIdx < totalQuestions - 1) { setCurrentQuestionIdx((prev) => prev + 1); game.recordAnswer(false); } else { handleSubmitQuiz(); } }}>
              <XCircle className="w-5 h-5 mr-2" />Still Learning
            </Button>
            <Button size="lg" className="bg-gradient-to-r from-emerald-500 to-teal-600"
              onClick={() => { setFlashcardFlipped(false); setFlashcardKnown((prev) => new Set([...prev, currentQ.id])); game.incrementCombo(); game.recordAnswer(true); game.addXP(10); fireSmallConfetti(); if (currentQuestionIdx < totalQuestions - 1) { setCurrentQuestionIdx((prev) => prev + 1); } else { handleSubmitQuiz(); } }}>
              <CheckCircle className="w-5 h-5 mr-2" />Got It!
            </Button>
          </div>
        </main>
      </div>
    );
  }

  // ==================== SURVIVAL MODE ====================
  if (view === 'survival' && currentQuiz && currentQuestion) {
    const options = currentQuestion.options ? JSON.parse(currentQuestion.options) : [];

    return (
      <div className={`min-h-screen ${game.theme === 'dark' ? 'dark bg-gray-950 text-gray-100' : 'bg-gradient-to-br from-slate-50 via-white to-red-50/30'}`}>
        <header className={`border-b ${game.theme === 'dark' ? 'bg-gray-900/80 border-gray-800' : 'bg-white/80'} backdrop-blur-md sticky top-0 z-50`}>
          <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2"><Swords className="w-5 h-5 text-red-500" /><h1 className="font-semibold">Survival Mode</h1></div>
            <div className="flex items-center gap-3">
              <div className="flex gap-1">{[1, 2, 3].map((l) => <Heart key={l} className={`w-5 h-5 ${l <= lives ? 'text-red-500 fill-red-500' : 'text-gray-300'} ${lives <= 1 && l === lives ? 'animate-pulse' : ''}`} />)}</div>
              {game.combo > 1 && <Badge className="bg-amber-100 text-amber-700"><Zap className="w-3 h-3 mr-1" />{game.combo}x</Badge>}
              <Badge variant="outline">Q{currentQuestionIdx + 1}</Badge>
            </div>
          </div>
        </header>
        <main className="max-w-4xl mx-auto px-4 py-6">
          <motion.div key={currentQuestionIdx} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
            <Card className={`border-0 shadow-xl ${game.theme === 'dark' ? 'bg-gray-900' : ''}`}>
              <CardHeader>
                <CardTitle className="text-xl leading-relaxed">{currentQuestion.question}</CardTitle>
              </CardHeader>
              <CardContent>
                {currentQuestion.questionType === 'mcq' && options.length > 0 && (
                  <div className="space-y-3">
                    {options.map((option: string, idx: number) => (
                      <button key={idx} className={`w-full p-4 rounded-xl border-2 text-left transition-all hover:border-gray-300 dark:border-gray-700 dark:hover:border-gray-500 ${game.theme === 'dark' ? 'border-gray-700' : 'border-gray-200'}`}
                        onClick={() => handleSurvivalAnswer(currentQuestion.id, option, currentQuestion.correctAnswer)}>
                        {option}
                      </button>
                    ))}
                  </div>
                )}
                {currentQuestion.questionType === 'true_false' && (
                  <div className="grid grid-cols-2 gap-4">
                    {['True', 'False'].map((opt) => (
                      <button key={opt} className="p-6 rounded-xl border-2 text-center font-semibold text-lg transition-all hover:border-emerald-400 dark:border-gray-700"
                        onClick={() => handleSurvivalAnswer(currentQuestion.id, opt, currentQuestion.correctAnswer)}>
                        {opt}
                      </button>
                    ))}
                  </div>
                )}
                {(currentQuestion.questionType === 'fill_blank' || currentQuestion.questionType === 'short_answer') && (
                  <div className="space-y-3">
                    <Input placeholder="Type your answer..." className="text-lg" onKeyDown={(e) => { if (e.key === 'Enter') { const val = (e.target as HTMLInputElement).value; handleSurvivalAnswer(currentQuestion.id, val, currentQuestion.correctAnswer); } }} />
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </main>
      </div>
    );
  }

  // ==================== RESULTS VIEW ====================
  if (view === 'results' && attemptResult) {
    const gradeInfo = getGrade(attemptResult.score, attemptResult.totalPoints);
    const percentage = attemptResult.totalPoints > 0 ? Math.round((attemptResult.score / attemptResult.totalPoints) * 100) : 0;
    const difficultyBreakdown = attemptResult.answers.reduce((acc, a) => { const d = a.question.difficulty; if (!acc[d]) acc[d] = { correct: 0, total: 0 }; acc[d].total++; if (a.isCorrect) acc[d].correct++; return acc; }, {} as Record<string, { correct: number; total: number }>);
    const typeBreakdown = attemptResult.answers.reduce((acc, a) => { const t = a.question.questionType; if (!acc[t]) acc[t] = { correct: 0, total: 0 }; acc[t].total++; if (a.isCorrect) acc[t].correct++; return acc; }, {} as Record<string, { correct: number; total: number }>);

    return (
      <div className={`min-h-screen ${game.theme === 'dark' ? 'dark bg-gray-950 text-gray-100' : 'bg-gradient-to-br from-slate-50 via-white to-emerald-50/30'}`}>
        <header className={`border-b ${game.theme === 'dark' ? 'bg-gray-900/80 border-gray-800' : 'bg-white/80'} backdrop-blur-md sticky top-0 z-50`}>
          <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3"><Trophy className="w-5 h-5 text-amber-500" /><h1 className="font-semibold">Quiz Results</h1></div>
        </header>
        <main className="max-w-4xl mx-auto px-4 py-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            {/* Score Card */}
            <Card className="border-0 shadow-xl mb-6 overflow-hidden">
              <div className="bg-gradient-to-r from-emerald-500 to-teal-600 p-8 text-white text-center">
                <Crown className="w-16 h-16 mx-auto mb-3" style={{ color: 'white' }} />
                <h2 className="text-5xl font-bold mb-2">{percentage}%</h2>
                <p className="text-xl font-semibold mb-1">{gradeInfo.label}</p>
                <p className="text-emerald-100">{attemptResult.score} out of {attemptResult.totalPoints} correct</p>
                <div className="flex items-center justify-center gap-6 mt-4 text-sm text-emerald-100">
                  <span className="flex items-center gap-1"><Timer className="w-4 h-4" />{formatTime(attemptResult.timeSpent)}</span>
                  <span className="flex items-center gap-1"><Zap className="w-4 h-4" />+{attemptResult.xpEarned || attemptResult.score * 10} XP</span>
                  {attemptResult.comboMax > 1 && <span className="flex items-center gap-1"><Flame className="w-4 h-4" />{attemptResult.comboMax}x max combo</span>}
                  <Badge className="bg-white/20 text-white border-white/30">Grade: {gradeInfo.grade}</Badge>
                </div>
              </div>
            </Card>

            {/* Breakdown Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <Card className={`border-0 shadow-lg ${game.theme === 'dark' ? 'bg-gray-900' : ''}`}>
                <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Target className="w-4 h-4 text-orange-500" />By Difficulty</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {Object.entries(difficultyBreakdown).map(([diff, data]) => (
                    <div key={diff}><div className="flex justify-between text-sm"><span className="capitalize font-medium">{diff}</span><span>{data.correct}/{data.total}</span></div><Progress value={(data.correct / data.total) * 100} className="h-2" /></div>
                  ))}
                </CardContent>
              </Card>
              <Card className={`border-0 shadow-lg ${game.theme === 'dark' ? 'bg-gray-900' : ''}`}>
                <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Lightbulb className="w-4 h-4 text-amber-500" />By Type</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {Object.entries(typeBreakdown).map(([type, data]) => (
                    <div key={type}><div className="flex justify-between text-sm"><span className="font-medium">{type === 'mcq' ? 'MCQ' : type === 'true_false' ? 'T/F' : type === 'fill_blank' ? 'Fill Blank' : 'Short Answer'}</span><span>{data.correct}/{data.total}</span></div><Progress value={(data.correct / data.total) * 100} className="h-2" /></div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* Detailed Review */}
            <Card className={`border-0 shadow-xl ${game.theme === 'dark' ? 'bg-gray-900' : ''}`}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><BookOpen className="w-5 h-5 text-blue-500" />Detailed Review</CardTitle>
              </CardHeader>
              <CardContent>
                <Accordion type="multiple" className="space-y-2">
                  {attemptResult.answers.map((answer, idx) => (
                    <AccordionItem key={answer.id} value={answer.id} className={`border-2 rounded-xl px-4 ${answer.isCorrect ? 'border-green-200 bg-green-50/30 dark:border-green-800 dark:bg-green-900/10' : 'border-red-200 bg-red-50/30 dark:border-red-800 dark:bg-red-900/10'}`}>
                      <AccordionTrigger className="hover:no-underline py-3">
                        <div className="flex items-center gap-3 text-left">
                          {answer.isCorrect ? <CheckCircle className="w-5 h-5 text-green-500 shrink-0" /> : <XCircle className="w-5 h-5 text-red-500 shrink-0" />}
                          <span className="text-sm font-medium">Q{idx + 1}. {answer.question.question.slice(0, 80)}{answer.question.question.length > 80 ? '...' : ''}</span>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="space-y-3 pb-4">
                        <p className="text-sm">{answer.question.question}</p>
                        <div className="grid grid-cols-2 gap-3 text-sm">
                          <div className="p-2 bg-red-50 dark:bg-red-900/20 rounded"><span className="font-medium text-red-700 dark:text-red-400">Your Answer:</span> <span className="text-red-600 dark:text-red-300">{answer.userAnswer || '(none)'}</span></div>
                          <div className="p-2 bg-green-50 dark:bg-green-900/20 rounded"><span className="font-medium text-green-700 dark:text-green-400">Correct:</span> <span className="text-green-600 dark:text-green-300">{answer.question.correctAnswer}</span></div>
                        </div>
                        {answer.question.explanation && <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-sm text-blue-700 dark:text-blue-300"><Lightbulb className="w-4 h-4 inline mr-1" />{answer.question.explanation}</div>}
                        <Button variant="outline" size="sm" onClick={() => openTutor(answer.question, answer.userAnswer)} className="text-xs"><MessageSquare className="w-3 h-3 mr-1" />Ask AI Tutor</Button>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </CardContent>
              <CardFooter className="border-t pt-4 flex flex-wrap gap-2">
                <Button variant="outline" onClick={handleExportQuiz}><Download className="w-4 h-4 mr-2" />Export</Button>
                <Button variant="outline" onClick={handlePrintQuiz}><Printer className="w-4 h-4 mr-2" />Print</Button>
                <Button variant="outline" onClick={() => { handleShareQuiz(); setShareDialogOpen(true); }}><Share2 className="w-4 h-4 mr-2" />Share</Button>
                <div className="flex-1" />
                <Button variant="outline" onClick={() => { setCurrentQuiz(null); setAttemptResult(null); setView('dashboard'); }}><RotateCcw className="w-4 h-4 mr-2" />Home</Button>
                {currentQuiz && <Button onClick={() => handleRetakeQuiz(currentQuiz.id)} className="bg-gradient-to-r from-emerald-500 to-teal-600"><RotateCcw className="w-4 h-4 mr-2" />Retake</Button>}
              </CardFooter>
            </Card>
          </motion.div>
        </main>
      </div>
    );
  }

  // ==================== AI TUTOR VIEW ====================
  if (view === 'tutor') {
    return (
      <div className={`min-h-screen ${game.theme === 'dark' ? 'dark bg-gray-950 text-gray-100' : 'bg-gradient-to-br from-slate-50 via-white to-blue-50/30'}`}>
        <header className={`border-b ${game.theme === 'dark' ? 'bg-gray-900/80 border-gray-800' : 'bg-white/80'} backdrop-blur-md sticky top-0 z-50`}>
          <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setView('results')}><ChevronLeft className="w-4 h-4 mr-1" />Back to Results</Button>
            <Separator orientation="vertical" className="h-6" />
            <BrainCircuit className="w-5 h-5 text-blue-500" />
            <h1 className="font-semibold">AI Tutor</h1>
          </div>
        </header>
        <main className="max-w-3xl mx-auto px-4 py-6">
          {/* Context Card */}
          {tutorContext && (
            <Card className={`border-0 shadow-md mb-4 ${game.theme === 'dark' ? 'bg-gray-900' : ''}`}>
              <CardContent className="pt-4">
                <p className="text-sm font-medium mb-1">Question:</p>
                <p className="text-sm text-muted-foreground">{tutorContext.question}</p>
                {tutorContext.userAnswer && <p className="text-sm mt-1"><span className="text-red-500">Your answer:</span> {tutorContext.userAnswer}</p>}
                <p className="text-sm mt-1"><span className="text-green-500">Correct:</span> {tutorContext.correctAnswer}</p>
              </CardContent>
            </Card>
          )}
          {/* Chat Messages */}
          <div className="space-y-4 mb-4 min-h-[300px]">
            {tutorMessages.length === 0 && (
              <div className="text-center py-10">
                <BrainCircuit className="w-12 h-12 mx-auto text-blue-500 mb-3" />
                <h3 className="font-semibold text-lg mb-1">AI Tutor Ready!</h3>
                <p className="text-sm text-muted-foreground mb-4">Ask me anything about this question</p>
                <div className="flex flex-wrap gap-2 justify-center">
                  {['Why is the correct answer right?', 'Can you give me an example?', 'What should I study next?'].map((suggestion, i) => (
                    <Button key={i} variant="outline" size="sm" onClick={() => handleTutorChat(suggestion)}>{suggestion}</Button>
                  ))}
                </div>
              </div>
            )}
            {tutorMessages.map((msg, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] p-4 rounded-2xl ${msg.role === 'user' ? 'bg-emerald-500 text-white rounded-br-sm' : 'bg-gray-100 dark:bg-gray-800 rounded-bl-sm'}`}>
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                </div>
              </motion.div>
            ))}
            {isTutorLoading && (
              <div className="flex justify-start"><div className="p-4 rounded-2xl bg-gray-100 dark:bg-gray-800 rounded-bl-sm"><Loader2 className="w-5 h-5 animate-spin text-emerald-500" /></div></div>
            )}
            <div ref={chatEndRef} />
          </div>
          {/* Input */}
          <div className="flex gap-2">
            <Input placeholder="Ask the AI tutor..." value={tutorInput} onChange={(e) => setTutorInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && tutorInput.trim()) handleTutorChat(); }} className="flex-1" />
            <Button onClick={() => handleTutorChat()} disabled={isTutorLoading || !tutorInput.trim()} className="bg-gradient-to-r from-emerald-500 to-teal-600">
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </main>
      </div>
    );
  }

  // ==================== HISTORY VIEW ====================
  if (view === 'history') {
    return (
      <div className={`min-h-screen ${game.theme === 'dark' ? 'dark bg-gray-950 text-gray-100' : 'bg-gradient-to-br from-slate-50 via-white to-emerald-50/30'}`}>
        <header className={`border-b ${game.theme === 'dark' ? 'bg-gray-900/80 border-gray-800' : 'bg-white/80'} backdrop-blur-md sticky top-0 z-50`}>
          <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setView('dashboard')}><ChevronLeft className="w-4 h-4 mr-1" />Back</Button>
            <Separator orientation="vertical" className="h-6" />
            <History className="w-5 h-5 text-emerald-600" />
            <h1 className="font-semibold">Quiz History</h1>
          </div>
        </header>
        <main className="max-w-4xl mx-auto px-4 py-6">
          {/* Search & Filter */}
          <div className="flex flex-wrap gap-3 mb-6">
            <div className="flex-1 min-w-[200px]"><Input placeholder="Search quizzes..." value={historySearch} onChange={(e) => setHistorySearch(e.target.value)} className="w-full" /></div>
            <Select onValueChange={setHistoryFilter} defaultValue="all">
              <SelectTrigger className="w-[140px]"><Filter className="w-4 h-4 mr-1" /><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All Levels</SelectItem><SelectItem value="easy">Easy</SelectItem><SelectItem value="medium">Medium</SelectItem><SelectItem value="hard">Hard</SelectItem><SelectItem value="mixed">Mixed</SelectItem></SelectContent>
            </Select>
            <Select onValueChange={setHistorySort} defaultValue="newest">
              <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="newest">Newest</SelectItem><SelectItem value="oldest">Oldest</SelectItem><SelectItem value="most_attempted">Most Played</SelectItem></SelectContent>
            </Select>
          </div>

          {filteredHistory.length === 0 ? (
            <div className="text-center py-20">
              <BookOpen className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
              <h2 className="text-xl font-semibold mb-2">{quizHistory.length === 0 ? 'No Quizzes Yet' : 'No matches found'}</h2>
              <p className="text-muted-foreground mb-4">{quizHistory.length === 0 ? 'Generate your first quiz' : 'Try different search terms'}</p>
              <Button onClick={() => setView('create')} className="bg-gradient-to-r from-emerald-500 to-teal-600"><Plus className="w-4 h-4 mr-2" />Create Quiz</Button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredHistory.map((quiz) => {
                const bestScore = quiz.attempts?.reduce((best: number, a: any) => { const pct = quiz._count?.questions ? (a.score / quiz._count.questions) * 100 : 0; return pct > best ? pct : best; }, 0);
                return (
                  <Card key={quiz.id} className={`border-0 shadow-lg hover:shadow-xl transition-shadow ${game.theme === 'dark' ? 'bg-gray-900' : ''}`}>
                    <CardContent className="pt-6">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <h3 className="font-semibold truncate">{quiz.title}</h3>
                            <Badge variant="outline" className="capitalize text-xs">{quiz.difficulty}</Badge>
                            {quiz.tags && quiz.tags.split(',').filter(Boolean).map((tag: string) => (
                              <Badge key={tag} variant="secondary" className="text-xs">{tag.trim()}</Badge>
                            ))}
                          </div>
                          <p className="text-sm text-muted-foreground mb-2">{quiz.description}</p>
                          <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
                            <span className="flex items-center gap-1"><Hash className="w-3 h-3" />{quiz._count?.questions || 0} questions</span>
                            <span className="flex items-center gap-1"><RotateCcw className="w-3 h-3" />{quiz._count?.attempts || 0} attempts</span>
                            {bestScore > 0 && <span className="flex items-center gap-1 text-emerald-600"><Trophy className="w-3 h-3" />Best: {Math.round(bestScore)}%</span>}
                            <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{new Date(quiz.createdAt).toLocaleDateString()}</span>
                            {quiz.quizFormat && quiz.quizFormat !== 'standard' && <Badge variant="secondary" className="text-xs">{quiz.quizFormat}</Badge>}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <TooltipProvider><Tooltip><TooltipTrigger asChild><Button size="sm" variant="outline" onClick={() => handleRetakeQuiz(quiz.id)}><RotateCcw className="w-4 h-4" /></Button></TooltipTrigger><TooltipContent>Retake</TooltipContent></Tooltip></TooltipProvider>
                          <TooltipProvider><Tooltip><TooltipTrigger asChild><Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(`${window.location.origin}?quiz=${quiz.id}`); toast({ title: 'Link copied!' }); }}><Share2 className="w-4 h-4" /></Button></TooltipTrigger><TooltipContent>Share</TooltipContent></Tooltip></TooltipProvider>
                          <TooltipProvider><Tooltip><TooltipTrigger asChild><Button size="sm" variant="outline" className="text-red-500" onClick={() => handleDeleteQuiz(quiz.id)}><Trash2 className="w-4 h-4" /></Button></TooltipTrigger><TooltipContent>Delete</TooltipContent></Tooltip></TooltipProvider>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </main>
      </div>
    );
  }

  // ==================== REVIEW VIEW (Spaced Repetition) ====================
  if (view === 'review' && reviewQuestions.length > 0) {
    const currentReview = reviewQuestions[currentReviewIdx];
    const currentQ = currentReview?.question;

    return (
      <div className={`min-h-screen ${game.theme === 'dark' ? 'dark bg-gray-950 text-gray-100' : 'bg-gradient-to-br from-slate-50 via-white to-blue-50/30'}`}>
        <header className={`border-b ${game.theme === 'dark' ? 'bg-gray-900/80 border-gray-800' : 'bg-white/80'} backdrop-blur-md sticky top-0 z-50`}>
          <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setView('dashboard')}><ChevronLeft className="w-4 h-4 mr-1" />Back</Button>
            <Separator orientation="vertical" className="h-6" />
            <BookMarked className="w-5 h-5 text-blue-500" />
            <h1 className="font-semibold">Spaced Repetition Review</h1>
            <Badge variant="outline">{currentReviewIdx + 1}/{reviewQuestions.length}</Badge>
          </div>
        </header>
        <main className="max-w-4xl mx-auto px-4 py-6">
          {currentQ && (
            <Card className={`border-0 shadow-xl ${game.theme === 'dark' ? 'bg-gray-900' : ''}`}>
              <CardHeader>
                <div className="flex items-center gap-2"><Badge variant="secondary">Box {currentReview.box}/5</Badge><Badge variant="outline">Next review: {new Date(currentReview.nextReviewAt).toLocaleDateString()}</Badge></div>
                <CardTitle className="text-xl mt-3">{currentQ.question}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-900/20"><p className="font-medium text-emerald-700 dark:text-emerald-400">Answer: {currentQ.correctAnswer}</p></div>
                {currentQ.explanation && <p className="text-sm text-muted-foreground">{currentQ.explanation}</p>}
              </CardContent>
              <CardFooter className="border-t pt-4 flex justify-between">
                <Button variant="outline" className="border-red-300 text-red-600 hover:bg-red-50" onClick={async () => {
                  await fetch('/api/review-quiz', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reviewItemId: currentReview.id, correct: false }) });
                  setCurrentReviewIdx((prev) => prev + 1);
                  if (currentReviewIdx >= reviewQuestions.length - 1) { toast({ title: 'Review complete!' }); setView('dashboard'); }
                }}><XCircle className="w-4 h-4 mr-2" />Still Learning</Button>
                <Button className="bg-gradient-to-r from-emerald-500 to-teal-600" onClick={async () => {
                  await fetch('/api/review-quiz', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reviewItemId: currentReview.id, correct: true }) });
                  game.addXP(5);
                  setCurrentReviewIdx((prev) => prev + 1);
                  fireSmallConfetti();
                  if (currentReviewIdx >= reviewQuestions.length - 1) { toast({ title: 'Review complete! +5 XP each' }); setView('dashboard'); }
                }}><CheckCircle className="w-4 h-4 mr-2" />Got It!</Button>
              </CardFooter>
            </Card>
          )}
        </main>
      </div>
    );
  }

  return null;
}
