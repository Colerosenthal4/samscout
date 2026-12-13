import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { AccessForm } from "@/components/home/access-form";
import { ProductDemo } from "@/components/home/product-demo";
import { HeroVideo, TileVideo, VideoProvider } from "@/components/home/video";
import { dbConfigured } from "@/lib/db";
import { latestProfile, rankedLeads, type RankedLead } from "@/lib/scout";
import { rankedForVisitor } from "@/lib/visitor";
import { formatDate, shortAgency } from "@/lib/utils";
import "./home.css";

export default function Home() {
  return (
    <main className="home">
      <VideoProvider>
        <div className="hero">
          <HeroVideo />
          <div className="wrap hg">
            <div>
              <h1>Find government contracts your business can win</h1>
              <p>
                SamScout is AI software for government contractors. It searches SAM.gov every night, ranks the contracts
                that fit what you sell, and reads the fine print before you bid.
              </p>
              <div className="cta">
                <Link className="btn" href="/try">
                  Try it with your business
                </Link>
                <a className="btn alt" href="#live">
                  See live leads
                </a>
              </div>
            </div>
            <div className="lead">
              <div className="h">
                <div>
                  <b>Shipping and Storage Container</b>
                  <small>Defense Logistics Agency, 200 units</small>
                </div>
                <div className="st num">85</div>
              </div>
              <div className="ln">
                <span>Set-aside</span>100% small business
              </div>
              <div className="ln">
                <span>Due</span>January 7, 2027
              </div>
              <div className="ln bad">
                <span>Drawings</span>Export-controlled, 6 to 10 weeks
              </div>
              <div className="ln bad">
                <span>Testing</span>First Article Test required
              </div>
              <div className="ln bad">
                <span>Security</span>CMMC Level 2 required
              </div>
              <div className="no">
                <b>NO-GO</b>Three dealbreakers found before you spent a minute quoting it.
              </div>
            </div>
          </div>
        </div>

        <section>
          <div className="wrap prob">
            <div>
              <h2>Spend your day quoting, not searching</h2>
              <p>
                Thousands of solicitations hit SAM.gov. Finding the few you can win, then reading every page, can eat
                your whole day.
              </p>
              <div className="vs">
                <div>
                  <span>On your own</span>
                  <span>With SamScout</span>
                </div>
                <div>
                  <span>Scroll through SAM.gov</span>
                  <span>Ranked leads every morning</span>
                </div>
                <div>
                  <span>Read every PDF</span>
                  <span>A plain-English summary</span>
                </div>
                <div>
                  <span>Find dealbreakers late</span>
                  <span>Go or no-go up front</span>
                </div>
              </div>
            </div>
            <div className="im">
              <Image
                src="/media/warehouse.jpg"
                alt="Long rows of parts shelving in a military supply warehouse"
                width={1280}
                height={853}
                sizes="(max-width: 900px) 100vw, 600px"
              />
            </div>
          </div>
        </section>

        <section className="prod" id="product">
          <div className="wrap">
            <div className="hd">
              <h2>Your next bid, already sorted</h2>
              <p>Every lead comes with a score and the reason behind it. Click one to take a look.</p>
            </div>
            <ProductDemo />
            <div className="tri">
              <div>
                <h3>Ranked leads</h3>
                <p>Contracts scored from 0 to 100 for your products, your size and your set-asides.</p>
              </div>
              <div>
                <h3>Go or no-go</h3>
                <p>The requirements, deadlines and dealbreakers, pulled from the full solicitation.</p>
              </div>
              <div>
                <h3>Supplier emails</h3>
                <p>A quote request with the part numbers and specs, ready for you to send.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="who">
          <div className="wrap">
            <h2>Built for the companies that supply the mission</h2>
            <div className="wh">
              <div className="tile">
                <TileVideo src="/media/shop.mp4" poster="/media/shop.jpg" />
                <div>
                  <h3>Machine shops</h3>
                  <p>Parts, hardware and fabricated metal</p>
                </div>
              </div>
              <div className="tile">
                <Image src="/media/loader.jpg" alt="Cargo handler lifting a container at sunset" fill sizes="(max-width: 900px) 100vw, 400px" />
                <div>
                  <h3>Equipment suppliers</h3>
                  <p>Containers, batteries and tools</p>
                </div>
              </div>
              <div className="tile">
                <Image src="/media/pallets.jpg" alt="Pallets of cargo loaded inside a C-17" fill sizes="(max-width: 900px) 100vw, 400px" />
                <div>
                  <h3>Distributors</h3>
                  <p>Maintenance supplies and everyday stock</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="how" id="how">
          <div className="wrap">
            <h2>How it works</h2>
            <div className="tri">
              <div>
                <h3>Tell it what you sell</h3>
                <p>Describe your business in plain English. SamScout works out the NAICS codes and keywords.</p>
              </div>
              <div>
                <h3>It searches every night</h3>
                <p>New solicitations are pulled from SAM.gov and ranked for your business.</p>
              </div>
              <div>
                <h3>You decide what to bid</h3>
                <p>Read the summary, check the go or no-go call, and send the quote request.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="live" id="live">
          <Image src="/media/tank.jpg" alt="" fill sizes="100vw" />
          <div className="wrap">
            <div className="row">
              <div>
                <h2>Live leads</h2>
                <p>Real contracts SamScout found for 712 Federal Supply.</p>
              </div>
              <Link className="btn" href="/scout">
                See all live leads
              </Link>
            </div>
            <Suspense fallback={null}>
              <LiveLeads />
            </Suspense>
          </div>
        </section>

        <section className="end" id="access">
          <Image src="/media/plane.jpg" alt="" fill sizes="100vw" />
          <div className="wrap endg">
            <div>
              <h2>Put SamScout to work for your business</h2>
              <p className="l">
                We&apos;re supporting the people who serve by helping American suppliers get them what they need.
              </p>
            </div>
            <AccessForm />
          </div>
        </section>
      </VideoProvider>
    </main>
  );
}

/** The top four leads. Shows nothing if the database is off, empty or down, so the page still works. */
async function LiveLeads() {
  await connection();
  let leads: RankedLead[] = [];
  try {
    const profile = dbConfigured() ? await latestProfile() : null;
    if (profile) leads = rankedForVisitor(await rankedLeads(profile.id, 4));
  } catch (err) {
    console.error("Homepage leads failed:", err);
  }
  if (leads.length === 0) return null;
  return (
    <div className="tb">
      {leads.map((l) => (
        <Link key={l.notice_id} href={`/lead/${encodeURIComponent(l.notice_id)}`}>
          <span className="st">{l.score}</span>
          <strong>{l.notices.title}</strong>
          <span>{shortAgency(l.notices.agency)}</span>
          <span>{l.notices.response_deadline && `Due ${formatDate(l.notices.response_deadline)}`}</span>
        </Link>
      ))}
    </div>
  );
}
