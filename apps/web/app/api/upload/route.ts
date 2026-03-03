import { NextRequest, NextResponse } from 'next/server';

const MAX_SIZE = 10 * 1024 * 1024; // 10MB

export async function POST(req: NextRequest) {
  const apiKey = process.env.TRELLO_API_KEY;
  const token = process.env.TRELLO_TOKEN;
  const boardId = process.env.TRELLO_BOARD_ID;

  if (!apiKey || !token || !boardId) {
    return NextResponse.json(
      { error: 'Trello credentials not configured' },
      { status: 500 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const cardId = formData.get('cardId') as string | null;
    
    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }
    
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: 'File too large (max 10MB)' }, { status: 413 });
    }

    if (!cardId) {
      return NextResponse.json({ error: 'No card ID provided' }, { status: 400 });
    }

    // Upload attachment to Trello card
    const uploadFormData = new FormData();
    uploadFormData.append('file', file);
    uploadFormData.append('key', apiKey);
    uploadFormData.append('token', token);

    const response = await fetch(
      `https://api.trello.com/1/cards/${cardId}/attachments`,
      {
        method: 'POST',
        body: uploadFormData,
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[Trello Upload] Error:', errorText);
      return NextResponse.json(
        { error: 'Failed to upload to Trello' },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('[Upload API] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Upload failed' },
      { status: 500 }
    );
  }
}
