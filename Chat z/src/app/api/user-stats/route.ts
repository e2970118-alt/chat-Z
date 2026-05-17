import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
  try {
    let user = await db.user.findUnique({
      where: { id: 'local-user' },
      include: { badges: true, attempts: true },
    });

    if (!user) {
      user = await db.user.create({
        data: { id: 'local-user', name: 'Quiz Master' },
        include: { badges: true, attempts: true },
      });
    }

    // Calculate average score
    const completedAttempts = user.attempts.filter((a) => a.totalPoints > 0);
    const avgScore = completedAttempts.length > 0
      ? completedAttempts.reduce((acc, a) => acc + (a.score / a.totalPoints) * 100, 0) / completedAttempts.length
      : 0;

    // Check streak
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const lastActive = new Date(user.lastActiveAt);
    lastActive.setHours(0, 0, 0, 0);
    const diffDays = Math.floor((today.getTime() - lastActive.getTime()) / (1000 * 60 * 60 * 24));

    let streak = user.streak;
    if (diffDays === 1) {
      // Consecutive day
      streak = user.streak + 1;
      await db.user.update({ where: { id: user.id }, data: { streak } });
    } else if (diffDays > 1) {
      // Streak broken
      streak = 1;
      await db.user.update({ where: { id: user.id }, data: { streak } });
    }

    // Check 7-day streak badge
    if (streak >= 7) {
      const existingBadge = user.badges.find((b) => b.type === 'streak_7');
      if (!existingBadge) {
        await db.badge.create({
          data: { userId: user.id, type: 'streak_7', name: '7-Day Streak', icon: '🔥' },
        });
      }
    }

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        xp: user.xp,
        level: Math.floor(user.xp / 100) + 1,
        streak,
        badges: user.badges,
        totalQuizzes: user.attempts.length,
        totalAttempts: user.attempts.length,
        avgScore: Math.round(avgScore),
      },
    });
  } catch (error: any) {
    console.error('User stats error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to get user stats' },
      { status: 500 }
    );
  }
}
