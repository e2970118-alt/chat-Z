import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import ZAI from 'z-ai-web-dev-sdk';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      content, sourceType, sourceName, difficulty, numQuestions,
      questionTypes, timeLimit, tags, quizFormat, isPublic, userId,
    } = body;

    if (!content || content.trim().length < 50) {
      return NextResponse.json(
        { error: 'Content is too short to generate a meaningful quiz. Please provide at least a paragraph of text.' },
        { status: 400 }
      );
    }

    const zai = await ZAI.create();

    const typesList = questionTypes || 'mcq,true_false,fill_blank';
    const diffLevel = difficulty || 'mixed';
    const qCount = numQuestions || 10;
    const perQuestionTime = timeLimit || null;
    const quizTags = tags || '';
    const format = quizFormat || 'standard';
    const publicQuiz = isPublic || false;

    const prompt = `You are an expert quiz creator. Based on the following content, create a professional-level quiz.

CONTENT:
"""
${content.slice(0, 8000)}
"""

REQUIREMENTS:
- Generate exactly ${qCount} questions
- Difficulty level: ${diffLevel}
- Question types to include: ${typesList} (distribute evenly)
- For "mcq" type: provide 4 options (A, B, C, D) with one correct answer
- For "true_false" type: provide True/False options
- For "fill_blank" type: provide the exact word/phrase that fills the blank
- For "short_answer" type: provide a concise correct answer
- Each question must have a detailed explanation of why the answer is correct
- Make questions that test deep understanding, not just memorization
- Include application-level and analysis-level questions

Return your response as a JSON array with this exact structure:
[
  {
    "questionType": "mcq|true_false|fill_blank|short_answer",
    "question": "The question text",
    "options": ["A) option1", "B) option2", "C) option3", "D) option4"],
    "correctAnswer": "The correct option text or answer",
    "explanation": "Detailed explanation of why this is correct",
    "difficulty": "easy|medium|hard"
  }
]

IMPORTANT: Return ONLY the JSON array, no markdown, no extra text. Each question must be unique and test different concepts from the content.`;

    const completion = await zai.chat.completions.create({
      messages: [
        {
          role: 'system',
          content: 'You are a professional quiz creator who generates high-quality, thought-provoking questions. Always respond with valid JSON only.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.7,
      max_tokens: 4000,
    });

    const responseText = completion.choices[0]?.message?.content || '[]';

    let questions;
    try {
      const jsonMatch = responseText.match(/\[[\s\S]*\]/);
      const jsonStr = jsonMatch ? jsonMatch[0] : responseText;
      questions = JSON.parse(jsonStr);
    } catch (e) {
      console.error('Failed to parse AI response:', e);
      console.error('Raw response:', responseText.slice(0, 500));
      return NextResponse.json(
        { error: 'Failed to generate quiz questions. Please try again.' },
        { status: 500 }
      );
    }

    if (!Array.isArray(questions) || questions.length === 0) {
      return NextResponse.json(
        { error: 'No valid questions were generated. Please try again with different content.' },
        { status: 500 }
      );
    }

    // Ensure local user exists
    let localUserId = userId || 'local-user';
    const existingUser = await db.user.findUnique({ where: { id: localUserId } });
    if (!existingUser) {
      const user = await db.user.create({
        data: { id: localUserId, name: 'Quiz Master' },
      });
      localUserId = user.id;
    }

    // Create quiz in database
    const quiz = await db.quiz.create({
      data: {
        title: `Quiz: ${sourceName || 'Custom Content'}`,
        description: `Generated from ${sourceType} with ${questions.length} questions at ${diffLevel} difficulty`,
        sourceType,
        sourceName: sourceName || null,
        content: content.slice(0, 5000),
        difficulty: diffLevel,
        numQuestions: questions.length,
        questionTypes: typesList,
        timeLimit: perQuestionTime,
        tags: quizTags,
        quizFormat: format,
        isPublic: publicQuiz,
        userId: localUserId,
        questions: {
          create: questions.map((q: any, index: number) => ({
            questionType: q.questionType || 'mcq',
            question: q.question || '',
            options: q.options ? JSON.stringify(q.options) : null,
            correctAnswer: q.correctAnswer || '',
            explanation: q.explanation || '',
            difficulty: q.difficulty || 'medium',
            order: index,
          })),
        },
      },
      include: {
        questions: true,
      },
    });

    // Create review items for spaced repetition
    await db.reviewItem.createMany({
      data: questions.map((q: any) => {
        const question = quiz.questions.find(
          (pq: any) => pq.question === q.question
        );
        if (!question) return null;
        return {
          userId: localUserId,
          questionId: question.id,
          box: 1,
          nextReviewAt: new Date(),
          lastReviewedAt: new Date(),
        };
      }).filter(Boolean),
    });

    return NextResponse.json({ quiz });
  } catch (error: any) {
    console.error('Generate quiz error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to generate quiz' },
      { status: 500 }
    );
  }
}
