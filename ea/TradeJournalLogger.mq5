//+------------------------------------------------------------------+
//|                                         TradeJournalLogger.mq5   |
//|                                   MT5 Trade Journal EA            |
//|                     Sends trade data to webhook on open/close     |
//+------------------------------------------------------------------+
#property copyright "Trade Journal"
#property version   "1.00"
#property strict

#include <Trade\Trade.mqh>

//--- Input parameters
input string WebhookURL = "https://your-app.onrender.com/api/trade-log"; // Webhook URL
input int    MagicFilter = 0;    // Magic number filter (0 = all)
input bool   LogOnOpen   = true; // Log trades when opened
input bool   BackfillHistory = true; // Backfill closed trades on init

//--- Global state
string lastError = "";

//+------------------------------------------------------------------+
//| Expert initialization function                                    |
//+------------------------------------------------------------------+
int OnInit()
{
   Print("TradeJournalLogger initialized. Webhook: ", WebhookURL);

   if(BackfillHistory)
   {
      Print("Backfilling trade history...");
      BackfillClosedTrades();
   }

   return(INIT_SUCCEEDED);
}

//+------------------------------------------------------------------+
//| Expert deinitialization function                                  |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
   Print("TradeJournalLogger stopped. Reason: ", reason);
}

//+------------------------------------------------------------------+
//| OnTradeTransaction — fires on every trade event                   |
//+------------------------------------------------------------------+
void OnTradeTransaction(const MqlTradeTransaction &trans,
                        const MqlTradeRequest     &request,
                        const MqlTradeResult      &result)
{
   //--- We care about deal additions (fills / closes)
   if(trans.type != TRADE_TRANSACTION_DEAL_ADD)
      return;

   ulong dealTicket = trans.deal;
   if(dealTicket == 0)
      return;

   //--- Select the deal from history
   if(!HistoryDealSelect(dealTicket))
   {
      //--- Retry once after small wait
      Sleep(200);
      if(!HistoryDealSelect(dealTicket))
      {
         Print("Failed to select deal #", dealTicket);
         return;
      }
   }

   ENUM_DEAL_ENTRY dealEntry = (ENUM_DEAL_ENTRY)HistoryDealGetInteger(dealTicket, DEAL_ENTRY);
   long            magic     = HistoryDealGetInteger(dealTicket, DEAL_MAGIC);

   //--- Apply magic filter
   if(MagicFilter != 0 && magic != MagicFilter)
      return;

   //--- Only process entry (open) and exit (close) deals
   if(dealEntry != DEAL_ENTRY_IN && dealEntry != DEAL_ENTRY_OUT && dealEntry != DEAL_ENTRY_INOUT)
      return;

   //--- Skip balance / credit / bonus operations
   ENUM_DEAL_TYPE dealType = (ENUM_DEAL_TYPE)HistoryDealGetInteger(dealTicket, DEAL_TYPE);
   if(dealType != DEAL_TYPE_BUY && dealType != DEAL_TYPE_SELL)
      return;

   //--- If it's an IN deal and LogOnOpen is false, skip
   if(dealEntry == DEAL_ENTRY_IN && !LogOnOpen)
      return;

   //--- Build payload and send
   string payload = BuildPayloadFromDeal(dealTicket);
   if(payload != "")
      SendToWebhook(payload);
}

//+------------------------------------------------------------------+
//| Build JSON payload from a history deal ticket                     |
//+------------------------------------------------------------------+
string BuildPayloadFromDeal(ulong dealTicket)
{
   if(!HistoryDealSelect(dealTicket))
      return "";

   //--- Deal fields
   long   positionId  = HistoryDealGetInteger(dealTicket, DEAL_POSITION_ID);
   string symbol      = HistoryDealGetString(dealTicket,  DEAL_SYMBOL);
   long   dealTypeLng = HistoryDealGetInteger(dealTicket, DEAL_TYPE);
   double volume      = HistoryDealGetDouble(dealTicket,  DEAL_VOLUME);
   double price       = HistoryDealGetDouble(dealTicket,  DEAL_PRICE);
   double profit      = HistoryDealGetDouble(dealTicket,  DEAL_PROFIT);
   double swap        = HistoryDealGetDouble(dealTicket,  DEAL_SWAP);
   double commission  = HistoryDealGetDouble(dealTicket,  DEAL_COMMISSION);
   long   magic       = HistoryDealGetInteger(dealTicket, DEAL_MAGIC);
   string comment     = HistoryDealGetString(dealTicket,  DEAL_COMMENT);
   long   dealTime    = HistoryDealGetInteger(dealTicket, DEAL_TIME);
   ENUM_DEAL_ENTRY entry = (ENUM_DEAL_ENTRY)HistoryDealGetInteger(dealTicket, DEAL_ENTRY);

   string direction = (dealTypeLng == DEAL_TYPE_BUY) ? "BUY" : "SELL";

   //--- Try to find the matching position for open/close prices
   double openPrice  = 0;
   double closePrice = 0;
   string openTimeStr  = "";
   string closeTimeStr = "";
   ulong  posTicket  = 0;

   string dealTimeStr = TimeToString((datetime)dealTime, TIME_DATE|TIME_SECONDS);
   // Normalize: replace space with T, append Z
   StringReplace(dealTimeStr, ".", "-");
   StringReplace(dealTimeStr, " ", "T");
   dealTimeStr += "Z";

   if(entry == DEAL_ENTRY_IN)
   {
      openPrice    = price;
      openTimeStr  = dealTimeStr;
      closePrice   = 0;
      closeTimeStr = "";
      posTicket    = (ulong)positionId;
   }
   else // OUT or INOUT
   {
      closePrice   = price;
      closeTimeStr = dealTimeStr;

      //--- Find the IN deal for this position to get open price
      if(HistorySelectByPosition(positionId))
      {
         int total = HistoryDealsTotal();
         for(int i = 0; i < total; i++)
         {
            ulong d = HistoryDealGetTicket(i);
            if((ENUM_DEAL_ENTRY)HistoryDealGetInteger(d, DEAL_ENTRY) == DEAL_ENTRY_IN)
            {
               openPrice = HistoryDealGetDouble(d, DEAL_PRICE);
               long ot   = HistoryDealGetInteger(d, DEAL_TIME);
               openTimeStr = TimeToString((datetime)ot, TIME_DATE|TIME_SECONDS);
               StringReplace(openTimeStr, ".", "-");
               StringReplace(openTimeStr, " ", "T");
               openTimeStr += "Z";
               posTicket = d; // use opening deal as the "ticket"
               break;
            }
         }
      }
   }

   //--- Use position ID as the primary ticket for deduplication
   ulong ticketToSend = (ulong)positionId;

   //--- Escape comment for JSON
   StringReplace(comment, "\"", "\\\"");
   StringReplace(comment, "\n", "\\n");

   //--- Build JSON
   string json = "{";
   json += "\"ticket\":"     + IntegerToString(ticketToSend) + ",";
   json += "\"deal_ticket\":" + IntegerToString(dealTicket) + ",";
   json += "\"symbol\":\""   + symbol     + "\",";
   json += "\"type\":\""     + direction  + "\",";
   json += "\"volume\":"     + DoubleToString(volume, 2) + ",";
   json += "\"open_price\":" + DoubleToString(openPrice, 5) + ",";
   json += "\"close_price\":" + DoubleToString(closePrice, 5) + ",";
   json += "\"open_time\":\""  + openTimeStr  + "\",";
   json += "\"close_time\":\"" + closeTimeStr + "\",";
   json += "\"profit\":"     + DoubleToString(profit, 2) + ",";
   json += "\"swap\":"       + DoubleToString(swap, 2) + ",";
   json += "\"commission\":" + DoubleToString(commission, 2) + ",";
   json += "\"magic\":"      + IntegerToString(magic) + ",";
   json += "\"comment\":\""  + comment + "\",";
   json += "\"entry\":\""    + EnumToString(entry) + "\"";
   json += "}";

   return json;
}

//+------------------------------------------------------------------+
//| Send JSON payload to webhook via HTTP POST                        |
//+------------------------------------------------------------------+
bool SendToWebhook(string jsonPayload)
{
   char   postData[];
   char   resultData[];
   string resultHeaders;
   string headers = "Content-Type: application/json\r\n";

   StringToCharArray(jsonPayload, postData, 0, StringLen(jsonPayload));

   ResetLastError();
   int statusCode = WebRequest(
      "POST",
      WebhookURL,
      headers,
      5000,          // timeout ms
      postData,
      resultData,
      resultHeaders
   );

   if(statusCode == -1)
   {
      int err = GetLastError();
      Print("WebRequest failed. Error: ", err, " — Make sure ", WebhookURL,
            " is whitelisted in Tools > Options > Expert Advisors > Allow WebRequest");
      return false;
   }

   if(statusCode >= 200 && statusCode < 300)
   {
      string response = CharArrayToString(resultData);
      Print("Trade logged successfully [HTTP ", statusCode, "]: ", response);
      return true;
   }

   string response = CharArrayToString(resultData);
   Print("Webhook returned HTTP ", statusCode, ": ", response);
   return false;
}

//+------------------------------------------------------------------+
//| Backfill all closed trades from account history                   |
//+------------------------------------------------------------------+
void BackfillClosedTrades()
{
   //--- Select full history
   if(!HistorySelect(0, TimeCurrent()))
   {
      Print("HistorySelect failed");
      return;
   }

   //--- Collect all unique position IDs that have OUT deals
   int totalDeals = HistoryDealsTotal();
   Print("Total deals in history: ", totalDeals);

   long sentPositions[];
   int  sentCount = 0;
   int  loggedCount = 0;

   for(int i = 0; i < totalDeals; i++)
   {
      ulong dealTicket = HistoryDealGetTicket(i);
      if(dealTicket == 0) continue;

      ENUM_DEAL_ENTRY entry   = (ENUM_DEAL_ENTRY)HistoryDealGetInteger(dealTicket, DEAL_ENTRY);
      ENUM_DEAL_TYPE  dtype   = (ENUM_DEAL_TYPE)HistoryDealGetInteger(dealTicket, DEAL_TYPE);
      long            magic   = HistoryDealGetInteger(dealTicket, DEAL_MAGIC);
      long            posId   = HistoryDealGetInteger(dealTicket, DEAL_POSITION_ID);

      //--- Filter
      if(dtype != DEAL_TYPE_BUY && dtype != DEAL_TYPE_SELL) continue;
      if(MagicFilter != 0 && magic != MagicFilter) continue;
      if(entry != DEAL_ENTRY_OUT && entry != DEAL_ENTRY_INOUT) continue;

      //--- Skip already-sent positions
      bool alreadySent = false;
      for(int j = 0; j < sentCount; j++)
      {
         if(sentPositions[j] == posId) { alreadySent = true; break; }
      }
      if(alreadySent) continue;

      //--- Add to sent list
      ArrayResize(sentPositions, sentCount + 1);
      sentPositions[sentCount] = posId;
      sentCount++;

      //--- Build and send payload for the closing deal
      string payload = BuildPayloadFromDeal(dealTicket);
      if(payload != "")
      {
         if(SendToWebhook(payload))
            loggedCount++;
         Sleep(100); // Rate-limit to avoid overwhelming the server
      }
   }

   Print("Backfill complete. Sent ", loggedCount, " closed trades out of ", sentCount, " positions.");
}

//+------------------------------------------------------------------+
//| OnTick — not used but required                                    |
//+------------------------------------------------------------------+
void OnTick() {}
//+------------------------------------------------------------------+
