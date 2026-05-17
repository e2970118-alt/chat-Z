import { NextRequest, NextResponse } from 'next/server';
import ZAI from 'z-ai-web-dev-sdk';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { question, userAnswer, correctAnswer, explanation, userQuestion } = body;

    const zai = await ZAI.create();

    const systemPrompt = `You are a friendly AI tutor helping a student understand quiz questions. Be encouraging, clear, and use examples. Keep responses concise (2-4 paragraphs max). Use analogies when helpful.`;

    const userPrompt = userQuestion
      ? userQuestion
      : `I got this quiz question wrong and need help understanding it:

Question: "${question}"
My Answer: "${userAnswer}"
Correct Answer: "${correctAnswer}"
${explanation ? `Explanation provided: "${explanation}"` : ''}

Please help me understand:
1. Why the correct answer is right
2. Why my answer was wrong
3. Give me a simple example or analogy to remember this`;

    const completion = await zai.chat.completions.create({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.7,
      max_tokens: 500,
    });

    const response = completion.choices[0]?.message?.content || 'Sorry, I couldn\'t generate a response. Please try again.';

    return NextResponse.json({ response });
  } catch (error: any) {
    console.error('AI Tutor error:', error);
    return NextResponse.json(
      { error: error.message || 'AI Tutor failed' },
      { status: 500 }
    );
  }
}
