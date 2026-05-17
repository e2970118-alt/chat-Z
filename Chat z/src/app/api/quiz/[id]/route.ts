import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const quiz = await db.quiz.findUnique({
      where: { id },
      include: {
        questions: { orderBy: { order: 'asc' } },
        attempts: {
          orderBy: { completedAt: 'desc' },
          include: { answers: true },
        },
      },
    });

    if (!quiz) {
      return NextResponse.json({ error: 'Quiz not found' }, { status: 404 });
    }

    return NextResponse.json({ quiz });
  } catch (error: any) {
    console.error('Get quiz error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to get quiz' },
      { status: 500 }
    );
  }
}
