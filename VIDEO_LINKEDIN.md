# ভিডিও ও LinkedIn প্যাকেজ

দৈর্ঘ্য: প্রায় ৯০ সেকেন্ড। Voice-over ইংরেজিতে, কারণ LinkedIn-এর দর্শক আন্তর্জাতিক।

## রেকর্ড করার আগে

- Trial চলতে থাকতেই (ফেব্রুয়ারি ২০২৭-এর মাঝামাঝির আগে) Fabric-এর অংশ রেকর্ড করে রাখুন।
- `01_bronze_dhis2`-এর লাইন ৩ ও ৪ (login), ব্রাউজারের bookmark, ইমেইল আর tenant-এর নাম ফ্রেমের বাইরে রাখুন বা blur করুন।
- `.env.local` বা কোনো client secret কখনো স্ক্রিনে আনবেন না।
- 1080p, ব্রাউজার zoom ১২৫%, notification বন্ধ। Caption দিন, অনেকেই শব্দ ছাড়া দেখেন।

## দৃশ্য ও voice-over

| সময় | স্ক্রিনে | Voice-over |
|---|---|---|
| ০:০০-০:০৮ | তৈরি dashboard, ম্যাপে একটা জেলায় ক্লিক | "Health data often sits in DHIS2, but turning it into decisions takes a lot of steps. I built the whole path, end to end." |
| ০:০৮-০:১৮ | Pipeline diagram (About পেজ) | "DHIS2 goes into Microsoft Fabric, through bronze, silver and gold layers, and out to a dashboard I coded myself instead of using Power BI." |
| ০:১৮-০:৩০ | Bronze notebook-এর ফলের লাইন | "The first notebook pulls monthly data from the DHIS2 API: 13 districts, 22 indicators, about five thousand records." |
| ০:৩০-০:৪২ | Silver-এর ফল, "missing 870" | "The silver layer adds names and dates. It also flags 870 missing reports, because a missing report is not the same as zero cases." |
| ০:৪২-০:৫৪ | Gold-এর alert টেবিল | "The gold layer prepares dashboard tables and flags districts above their expected range, using the average of earlier months plus two standard deviations." |
| ০:৫৪-১:১৮ | Dashboard: filter, trend, জেলা পেজ, alert তালিকা | "In the dashboard you can filter by indicator, month and district, see the trend, check who has not reported, and find which districts need a closer look." |
| ১:১৮-১:৩০ | About পেজের demo notice, শেষে নাম ও লিংক | "This uses DHIS2 public demo data. The same pipeline can be pointed at a real DHIS2 server. Thanks for watching." |

## LinkedIn পোস্ট

> I built a malaria dashboard end to end, from the DHIS2 API to a custom web app.
>
> The pipeline:
> - DHIS2 Web API as the source
> - Microsoft Fabric notebooks (PySpark) with bronze, silver and gold layers
> - A custom Next.js dashboard instead of Power BI
>
> The part I learned most from was missing data. Out of 5,954 expected district reports, 870 were never submitted. Treating those as zero would make a silent district look like a healthy one, so the dashboard shows them as "No report".
>
> The alert rule is simple on purpose: a district is flagged when it goes above the average of its earlier months plus two standard deviations. It does not account for season yet. That needs several years of data.
>
> This runs on the DHIS2 public demo database (Sierra Leone sample data), not real surveillance data.
>
> Live demo: [link]
> Code: [link]
>
> If you work with DHIS2, how do you handle late or missing reports?
>
> #DHIS2 #MicrosoftFabric #DataEngineering #PublicHealth #NextJS

## পোস্টের আগে মিলিয়ে নিন

- ডেটা নতুন করে export করলে 5,954, 870, 13 ও 22 সংখ্যাগুলো মিলিয়ে নিন।
- "Real-time", "AI-powered", "predicts outbreaks" লিখবেন না; প্রজেক্টে এগুলো নেই।
- Dashboard snapshot mode-এ চললে "live data" বলবেন না। Live mode চালু করলে তবেই GraphQL API-র কথা যোগ করুন।
- কেউ জিজ্ঞেস করলে AI tool ব্যবহারের কথা সোজাসুজি বলুন, আর প্রতিটা ধাপ নিজে ব্যাখ্যা করতে পারার মতো করে notebook তিনটা একবার পড়ে নিন।
- GitHub-এ দেওয়ার আগে repo-তে কোনো password, token বা `.env.local` নেই, তা দেখে নিন।
