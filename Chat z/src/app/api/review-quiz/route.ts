import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId') || 'guest';

    const now = new Date();
    const reviewItems = await db.reviewItem.findMany({
      where: {
        userId,
        nextReviewAt: { lte: now },
      },
      include: { question: { include: { quiz: true } } },
      orderBy: { nextReviewAt: 'asc' },
      take: 20,
    });

    return NextResponse.json({ reviewItems });
  } catch (error: any) {
    console.error('Review quiz error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { reviewItemId, correct, userId } = body;

    const item = await db.reviewItem.findUnique({ where: { id: reviewItemId } });
    if (!item) {
      return NextResponse.json({ error: 'Review item not found' }, { status: 404 });
    }

    // Leitner system: correct = move up a box, wrong = reset to box 1
    const newBox = correct ? Math.min(item.box + 1, 5) : 1;
    // Interval in days based on box: 1, 3, 7, 14, 30
    const intervals = [1, 3, 7, 14, 30];
    const daysToAdd = intervals[newBox - 1] || 30;
    const nextReview = new Date(Date.now() + daysToAdd * 86400000);

    await db.reviewItem.update({
      where: { id: reviewItemId },
      data: {
        box: newBox,
        nextReviewAt: nextReview,
        lastReviewedAt: new Date(),
      },
    });

    return NextResponse.json({ success: true, newBox, nextReviewAt: nextReview });
  } catch (error: any) {
    console.error('Update review error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
