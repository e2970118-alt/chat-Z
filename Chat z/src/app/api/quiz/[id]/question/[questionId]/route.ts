import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; questionId: string }> }
) {
  try {
    const { questionId } = await params;
    const body = await req.json();

    const question = await db.question.update({
      where: { id: questionId },
      data: {
        question: body.question,
        correctAnswer: body.correctAnswer,
        explanation: body.explanation,
        difficulty: body.difficulty,
        options: body.options,
        order: body.order,
      },
    });

    return NextResponse.json({ question });
  } catch (error: any) {
    console.error('Update question error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to update question' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; questionId: string }> }
) {
  try {
    const { questionId } = await params;
    await db.question.delete({ where: { id: questionId } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete question error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to delete question' },
      { status: 500 }
    );
  }
}
