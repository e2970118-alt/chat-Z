import { NextRequest, NextResponse } from 'next/server';
import ZAI from 'z-ai-web-dev-sdk';

// Route segment config
export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { imageBase64, imageFormat } = body;

    if (!imageBase64) {
      return NextResponse.json({ error: 'No image data provided' }, { status: 400 });
    }

    const zai = await ZAI.create();

    // Use Vision API to analyze the image — reads both handwritten and typed text
    const completion = await zai.chat.completions.createVision({
      model: 'glm-4v-flash',
      messages: [
        {
          role: 'system',
          content: 'You are an expert OCR and content extraction assistant. You can read and extract text from images, whether handwritten or computer-typed. Extract ALL text content accurately, preserving structure, headings, and key information. If the text is handwritten, do your best to interpret it. Return only the extracted text content, nothing else.'
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Please carefully read and extract ALL the text content from this image. This could be handwritten notes, printed text, a textbook page, lecture slides, or any other educational material. Extract everything accurately including:\n- All headings and subheadings\n- All body text and paragraphs\n- Any numbered or bulleted lists\n- Any formulas or equations\n- Any labels or captions\n- Any footnotes or side notes\n\nPreserve the structure and organization of the content. Return only the extracted text.'
            },
            {
              type: 'image_url',
              image_url: {
                url: `data:${imageFormat || 'image/jpeg'};base64,${imageBase64}`
              }
            }
          ]
        }
      ],
      temperature: 0.2,
    });

    const extractedText = completion.choices?.[0]?.message?.content || '';

    if (!extractedText || extractedText.trim().length < 10) {
      return NextResponse.json(
        { error: 'Could not extract enough text from this image. Please try a clearer image with more text content.' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      content: extractedText,
      charCount: extractedText.length,
    });
  } catch (error: any) {
    console.error('Analyze image error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to analyze image. Make sure the image contains readable text.' },
      { status: 500 }
    );
  }
}
