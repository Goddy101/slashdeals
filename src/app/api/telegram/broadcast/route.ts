// src/app/api/telegram/broadcast/route.ts
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { broadcastDealToTelegram } from '@/lib/notifications';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    
    // 1. Verify User Session
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // We don't even need the raw imageUrl from the frontend anymore
    const { title, price, dealId, isFlashBump } = await request.json();

    // 2. Security Check: Ensure the deal actually belongs to this user and is active
    const { data: deal } = await supabase
      .from('deals')
      .select('id, status')
      .eq('id', dealId)
      .eq('user_id', user.id)
      .single();

    if (!deal) {
      return NextResponse.json({ error: 'Deal not found or unauthorized' }, { status: 403 });
    }

    if (deal.status !== 'active') {
      return NextResponse.json({ error: 'Cannot broadcast inactive deals' }, { status: 400 });
    }

    // 3. Fire the Broadcast with the DYNAMIC FLYER!
    const appUrl = process.env.NEXT_SITE_URL || 'https://slashdeals.com.ng';
    const dealUrl = `${appUrl}/deal/${deal.id}`;
    
    // 🚀 THE MAGIC: Generate the high-res square flyer on the fly
    const flyerUrl = `${appUrl}/api/flyer/generate?deal_id=${deal.id}&format=square`;
    
    await broadcastDealToTelegram({
      title,
      price,
      imageUrl: flyerUrl, // Pass the flyer instead of the raw photo!
      dealUrl,
      isFlashBump
    });

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error('Telegram API Route Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}