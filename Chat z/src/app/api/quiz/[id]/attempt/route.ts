import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { answers, timeSpent, format } = body;

    // Get the quiz with questions
    const quiz = await db.quiz.findUnique({
      where: { id },
      include: { questions: true },
    });

    if (!quiz) {
      return NextResponse.json({ error: 'Quiz not found' }, { status: 404 });
    }

    // Ensure local user exists
    let localUserId = 'local-user';
    const existingUser = await db.user.findUnique({ where: { id: localUserId } });
    if (!existingUser) {
      await db.user.create({ data: { id: localUserId, name: 'Quiz Master' } });
    }

    // Calculate score and XP
    let correctCount = 0;
    let comboCount = 0;
    let comboMax = 0;
    let totalXp = 0;
    const answerRecords = [];

    for (const answer of answers) {
      const question = quiz.questions.find((q) => q.id === answer.questionId);
      if (!question) continue;

      const isCorrect =
        answer.userAnswer.trim().toLowerCase() ===
        question.correctAnswer.trim().toLowerCase();

      if (isCorrect) {
        correctCount++;
        comboCount++;
        if (comboCount > comboMax) comboMax = comboCount;
        // 10 XP per correct answer + 5 bonus per combo level
        const comboBonus = Math.min(comboCount - 1, 10) * 5;
        totalXp += 10 + comboBonus;
      } else {
        comboCount = 0;
      }

      answerRecords.push({
        attemptId: '', // Will be set after creating attempt
        questionId: answer.questionId,
        userAnswer: answer.userAnswer,
        isCorrect,
        timeSpent: answer.timeSpent || 0,
      });
    }

    // Create attempt
    const attempt = await db.attempt.create({
      data: {
        quizId: id,
        userId: localUserId,
        timeSpent: timeSpent || 0,
        totalPoints: quiz.questions.length,
        score: correctCount,
        xpEarned: totalXp,
        comboMax,
        format: format || quiz.quizFormat || 'standard',
      },
    });

    // Set attemptId on answer records and create them
    const finalAnswers = answerRecords.map((a) => ({
      ...a,
      attemptId: attempt.id,
    }));
    await db.answer.createMany({ data: finalAnswers });

    // Update user XP
    await db.user.update({
      where: { id: localUserId },
      data: {
        xp: { increment: totalXp },
        level: Math.floor((existingUser?.xp || 0 + totalXp) / 100) + 1,
        totalQuizzes: { increment: 1 },
        lastActiveAt: new Date(),
      },
    });

    // Check and award badges
    const user = await db.user.findUnique({
      where: { id: localUserId },
      include: { badges: true, attempts: true },
    });

    if (user) {
      const existingBadgeTypes = user.badges.map((b) => b.type);

      // First Quiz
      if (!existingBadgeTypes.includes('first_quiz')) {
        await db.badge.create({
          data: { userId: localUserId, type: 'first_quiz', name: 'First Quiz', icon: '🎯' },
        });
      }

      // Perfect Score
      if (correctCount === quiz.questions.length && !existingBadgeTypes.includes('perfect_score')) {
        await db.badge.create({
          data: { userId: localUserId, type: 'perfect_score', name: 'Perfect Score', icon: '💯' },
        });
      }

      // Speed Demon - average under 5s per question
      const avgTimePerQ = (timeSpent || 0) / quiz.questions.length;
      if (avgTimePerQ < 5 && avgTimePerQ > 0 && !existingBadgeTypes.includes('speed_demon')) {
        await db.badge.create({
          data: { userId: localUserId, type: 'speed_demon', name: 'Speed Demon', icon: '⚡' },
        });
      }

      // Quiz Master - 10 quizzes
      if (user.attempts.length >= 10 && !existingBadgeTypes.includes('quiz_master')) {
        await db.badge.create({
          data: { userId: localUserId, type: 'quiz_master', name: 'Quiz Master', icon: '👑' },
        });
      }

      // Knowledge Seeker - 50 quizzes
      if (user.attempts.length >= 50 && !existingBadgeTypes.includes('knowledge_seeker')) {
        await db.badge.create({
          data: { userId: localUserId, type: 'knowledge_seeker', name: 'Knowledge Seeker', icon: '📚' },
        });
      }

      // Survivor - complete survival with all lives
      if (format === 'survival' && correctCount === quiz.questions.length && !existingBadgeTypes.includes('survivor')) {
        await db.badge.create({
          data: { userId: localUserId, type: 'survivor', name: 'Survivor', icon: '🛡️' },
        });
      }

      // Combo King
      if (comboMax >= 10 && !existingBadgeTypes.includes('combo_king')) {
        await db.badge.create({
          data: { userId: localUserId, type: 'combo_king', name: 'Combo King', icon: '🔥' },
        });
      }
    }

    // Update review items for spaced repetition
    for (const answer of answerRecords) {
      const question = quiz.questions.find((q) => q.id === answer.questionId);
      if (!question) continue;

      const reviewItem = await db.reviewItem.findFirst({
        where: { userId: localUserId, questionId: answer.questionId },
      });

      if (reviewItem) {
        const intervals = [1, 3, 7, 14, 30]; // days per box
        let newBox = answer.isCorrect
          ? Math.min(reviewItem.box + 1, 5)
          : 1;
        const nextDays = intervals[newBox - 1] || 1;
        const nextReviewAt = new Date();
        nextReviewAt.setDate(nextReviewAt.getDate() + nextDays);

        await db.reviewItem.update({
          where: { id: reviewItem.id },
          data: {
            box: newBox,
            nextReviewAt,
            lastReviewedAt: new Date(),
          },
        });
      }
    }

    // Return detailed results
    const result = await db.attempt.findUnique({
      where: { id: attempt.id },
      include: {
        answers: { include: { question: true } },
        quiz: { include: { questions: true } },
      },
    });

    return NextResponse.json({ attempt: result });
  } catch (error: any) {
    console.error('Submit attempt error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to submit attempt' },
      { status: 500 }
    );
  }
}
