import { NextRequest, NextResponse } from 'next/server';
import ZAI from 'z-ai-web-dev-sdk';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { url } = body;

    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    // Validate URL format
    let parsedUrl;
    try {
      parsedUrl = new URL(url);
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        throw new Error('Invalid protocol');
      }
    } catch {
      return NextResponse.json(
        { error: 'Please provide a valid HTTP or HTTPS URL' },
        { status: 400 }
      );
    }

    const zai = await ZAI.create();

    // Use web search to get content from the URL
    const searchResult = await zai.functions.invoke('web_search', {
      query: `site:${parsedUrl.hostname} ${parsedUrl.pathname}`,
      num: 5,
    });

    // Also use AI to extract and summarize the content from search results
    let extractedContent = '';

    if (searchResult && Array.isArray(searchResult) && searchResult.length > 0) {
      const snippets = searchResult
        .map((r: any) => `${r.name}\n${r.snippet}`)
        .join('\n\n');

      // Use AI to expand the snippets into comprehensive content
      const completion = await zai.chat.completions.create({
        messages: [
          {
            role: 'system',
            content: 'You are a content extraction specialist. Based on search results, reconstruct the most comprehensive and accurate version of the original content.'
          },
          {
            role: 'user',
            content: `Based on these search results about ${url}, reconstruct the full content as accurately as possible. Include all key facts, concepts, and details:\n\n${snippets}`
          }
        ],
        temperature: 0.3,
        max_tokens: 3000,
      });

      extractedContent = completion.choices[0]?.message?.content || snippets;
    }

    if (!extractedContent || extractedContent.trim().length < 50) {
      return NextResponse.json(
        { error: 'Could not extract sufficient content from this URL. Try pasting the text directly.' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      content: extractedContent,
      sourceName: parsedUrl.hostname + parsedUrl.pathname.slice(0, 50),
    });
  } catch (error: any) {
    console.error('Analyze URL error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to analyze URL' },
      { status: 500 }
    );
  }
}
