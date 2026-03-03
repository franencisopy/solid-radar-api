import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const apiKey = process.env.TRELLO_API_KEY;
    const token = process.env.TRELLO_TOKEN;
    const boardId = process.env.TRELLO_BOARD_ID;

    if (!apiKey || !token || !boardId) {
      return NextResponse.json(
        { 
          error: 'Missing Trello credentials',
          missing: [
            !apiKey && 'TRELLO_API_KEY',
            !token && 'TRELLO_TOKEN',
            !boardId && 'TRELLO_BOARD_ID'
          ].filter(Boolean)
        },
        { status: 500 }
      );
    }

    const url = `https://api.trello.com/1/boards/${boardId}?lists=all&cards=open&members=all&labels=all&key=${apiKey}&token=${token}`;

    const response = await fetch(url);

    if (!response.ok) {
      const details = await response.text();
      return NextResponse.json(
        {
          error: 'Trello API request failed',
          trelloStatus: response.status,
          trelloStatusText: response.statusText,
          trelloDetails: details.substring(0, 1000),
          debug: {
            keyLast4: apiKey.slice(-4),
            tokenLast6: token.slice(-6),
            boardId
          }
        },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);

  } catch (error) {
    console.error('Board API error:', error);
    return NextResponse.json(
      {
        error: 'Server error',
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined
      },
      { status: 500 }
    );
  }
}
