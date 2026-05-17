import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
  try {
    const attempts = await db.attempt.findMany({
      where: {
        score: { gt: 0 },
      },
      orderBy: [
        { score: 'desc' },
        { timeSpent: 'asc' },
      ],
      take: 50,
      include: {
        quiz: {
          select: {
            id: true,
            title: true,
            difficulty: true,
            numQuestions: true,
            tags: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            level: true,
          },
        },
        answers: {
          select: {
            isCorrect: true,
          },
        },
      },
    });

    const leaderboard = attempts.map((a) => ({
      id: a.id,
      userId: a.userId,
      userName: a.user?.name || 'Anonymous',
      userLevel: a.user?.level || 1,
      quizId: a.quizId,
      quizTitle: a.quiz.title,
      quizDifficulty: a.quiz.difficulty,
      score: a.score,
      totalPoints: a.totalPoints,
      percentage: a.totalPoints > 0 ? Math.round((a.score / a.totalPoints) * 100) : 0,
      timeSpent: a.timeSpent,
      xpEarned: a.xpEarned,
      comboMax: a.comboMax,
      format: a.format,
      completedAt: a.completedAt,
    }));

    leaderboard.sort((a, b) => {
      if (b.percentage !== a.percentage) return b.percentage - a.percentage;
      return a.timeSpent - b.timeSpent;
    });

    return NextResponse.json({ leaderboard });
  } catch (error: any) {
    console.error('Leaderboard error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to get leaderboard' },
      { status: 500 }
    );
  }
}
