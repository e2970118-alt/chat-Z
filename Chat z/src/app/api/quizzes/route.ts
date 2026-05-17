import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get('query') || '';
    const difficulty = searchParams.get('difficulty') || '';
    const tag = searchParams.get('tag') || '';
    const isPublic = searchParams.get('isPublic');

    const where: any = {};

    if (query) {
      where.title = { contains: query };
    }
    if (difficulty && difficulty !== 'all') {
      where.difficulty = difficulty;
    }
    if (tag && tag !== 'all') {
      where.tags = { contains: tag };
    }
    if (isPublic === 'true') {
      where.isPublic = true;
    }

    const quizzes = await db.quiz.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { questions: true, attempts: true } },
        attempts: {
          orderBy: { completedAt: 'desc' },
          take: 1,
        },
      },
    });

    return NextResponse.json({ quizzes });
  } catch (error: any) {
    console.error('List quizzes error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to list quizzes' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Quiz ID required' }, { status: 400 });
    }

    await db.quiz.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete quiz error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to delete quiz' },
      { status: 500 }
    );
  }
}
