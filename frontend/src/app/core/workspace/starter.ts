export const starter = String.raw`\documentclass[a4paper,10pt]{article}

%-----------ENCODING / FONT (ATS-safe text extraction)-----------
\usepackage[T1]{fontenc}
\usepackage[utf8]{inputenc}
\usepackage{lmodern}                 % Latin Modern: same look as before, better text extraction
\input{glyphtounicode}               % maps glyphs back to real Unicode in the PDF
\pdfgentounicode=1                   % (pdfLaTeX only: Overleaf default compiler)

%-----------PACKAGES-----------
\usepackage[a4paper, left=0.5in, right=0.5in, top=0.5in, bottom=0.5in]{geometry}
\usepackage{titlesec}
\usepackage{enumitem}
\usepackage[english]{babel}
\usepackage{xcolor}
\usepackage[hidelinks, pdftitle={Jon Snow - Resume}, pdfauthor={Jon Snow}]{hyperref}

\pagestyle{empty}                    % no header/footer content at all
\urlstyle{same}
\raggedbottom
\raggedright
\setlength{\tabcolsep}{0in}

%-----------SECTION FORMATTING-----------
\titleformat{\section}{
  \vspace{-6pt}\scshape\raggedright\large\bfseries
}{}{0em}{}[\color{black}\titlerule \vspace{-5pt}]

%-----------CUSTOM COMMANDS-----------
\newcommand{\resumeItem}[1]{\item{#1 \vspace{-2pt}}}

\newcommand{\resumeSubheading}[4]{
  \vspace{-1pt}\item
    \begin{tabular*}{\linewidth}[t]{l@{\extracolsep{\fill}}r}
      \textbf{#1} & #2 \\
      \textit{#3} & \textit{#4} \\
    \end{tabular*}\vspace{-6pt}
}

\newcommand{\resumeProjectHeading}[2]{
  \item
  \begin{tabular*}{\linewidth}{@{}p{0.84\linewidth}@{\extracolsep{\fill}}r@{}}
    #1 & #2 \\
  \end{tabular*}\vspace{-6pt}
}

\newcommand{\resumeSubHeadingListStart}{\begin{itemize}[leftmargin=0.15in, label={}]}
\newcommand{\resumeSubHeadingListEnd}{\end{itemize}}
\newcommand{\resumeItemListStart}{\begin{itemize}[leftmargin=0.25in, label=\textbullet]}
\newcommand{\resumeItemListEnd}{\end{itemize}\vspace{-4pt}}

\begin{document}

%-----------HEADER-----------
% Tip: name, phone, professional email, city, and 2-3 relevant links. No photo, no full address.
\begin{center}
  {\Huge \scshape Jon Snow} \\ \vspace{6pt}
  \begin{tabular}{c@{\quad}c@{\quad}c@{\quad}c@{\quad}c}
     +44 7700 900123 & $|$ & \href{mailto:jon.snow@example.com}{jon.snow@example.com} & $|$ & Castle Black, The North \\
    \href{https://www.linkedin.com/in/example-profile}{linkedin.com/in/example-profile} & $|$ &
    \href{https://github.com/example-user}{github.com/example-user} & $|$ &
    \href{https://example.com}{example.com} \\
  \end{tabular}
\end{center}

%-----------EDUCATION-----------
% Tip: students keep Education first; experienced candidates move it below Experience.
\section{Education}
\resumeSubHeadingListStart
  \resumeSubheading
    {Castle Black Training Yard, The Wall}{298 AC -- 299 AC}
    {Diploma in Frontier Defence and Ranging (Cold-Weather Logistics, Wildling Relations)}{GPA: 3.9/4.0}
      \item \textbf{Relevant Coursework:} Fortification Engineering, Cold-Weather Logistics, Cavalry Tactics, Diplomacy and Negotiation, Reconnaissance, Crisis Leadership.
\resumeSubHeadingListEnd

%-----------EXPERIENCE-----------
% Tip: reverse-chronological order. Start each bullet with a strong action verb, use past tense
% for finished roles and present tense for the current one, and add a number to every bullet.
\section{Experience}
\resumeSubHeadingListStart
  \resumeSubheading
    {The Night's Watch}{300 AC -- Present}
    {Lord Commander $|$ \href{https://github.com/example-user/night-watch-operations}{\underline{GitHub}}}{Castle Black, The North}
    \resumeItemListStart
      \resumeItem{Lead a \textbf{1,200-person} garrison across \textbf{19 castles} and a \textbf{300-mile} defensive line, maintaining zero breaches of the Wall during a major winter.}
      \resumeItem{Negotiated the resettlement of \textbf{100,000 Wildlings} south of the Wall, turning a historic adversary into an allied force and growing available manpower by \textbf{8x}.}
      \resumeItem{Reorganised food and firewood supply routes, cutting projected winter shortages by \textbf{40\%} while keeping all castles above minimum stock.}
    \resumeItemListEnd
  \resumeSubheading
    {The Night's Watch}{298 AC -- 300 AC}
    {Steward and Ranger}{Castle Black, The North}
    \resumeItemListStart
      \resumeItem{Supported the Lord Commander on logistics, correspondence and strategy, and led \textbf{12-person} scouting parties beyond the Wall in extreme conditions.}
      \resumeItem{Gathered and reported intelligence on enemy movements that informed a garrison-wide defence plan, protecting \textbf{500+} personnel.}
    \resumeItemListEnd
\resumeSubHeadingListEnd

%-----------PROJECTS-----------
% Tip: 2-3 projects, each with the tools used and one or two outcome-focused bullets.
\section{Projects}
\resumeSubHeadingListStart
  \resumeProjectHeading
    {\textbf{Wall Defence Modernization Programme} $|$ \emph{Dragonglass, Wildfire Barrels, Scorpion Ballistae, Lookout Network}}
    {\href{https://github.com/example-user/wall-defence}{\underline{GitHub}}}
    \resumeItemListStart
      \resumeItem{Redesigned the defences of \textbf{3 key castles}, adding \textbf{40 scorpion ballistae} and a beacon-fire warning network that cut alert time from \textbf{15 minutes to under 3}.}
      \resumeItem{Introduced a weekly maintenance and drill schedule using \textbf{checklists} and \textbf{peer inspections}, raising equipment readiness from \textbf{60\% to 95\%}.}
    \resumeItemListEnd
  \resumeProjectHeading
    {\textbf{Dragonglass Mining and Supply Initiative} $|$ \emph{Old Tongue, Mining Crews, Supply Convoys, Tracking Ledger}}
    {\href{https://github.com/example-user/dragonglass-supply}{\underline{GitHub}}}
    \resumeItemListStart
      \resumeItem{Organised a \textbf{60-person} mining crew to extract and distribute \textbf{2,000+ dragonglass} weapons to every garrison within one season.}
      \resumeItem{Created a tracking ledger and convoy schedule that reduced weapon loss in transit by \textbf{30\%} and gave leadership real-time stock visibility.}
    \resumeItemListEnd
\resumeSubHeadingListEnd

%-----------SKILLS-----------
% Tip: group skills by category and list only skills you can discuss in an interview.
\section{Skills}
\begin{itemize}[leftmargin=0.15in, label={}]
  \item{
    \textbf{Languages}{: Common Tongue (native), Old Tongue (conversational), High Valyrian (basic)} \\
    \textbf{Leadership \& Strategy}{: Crisis Command, Team Building, Negotiation, Conflict Resolution, Defensive Planning} \\
    \textbf{Operations \& Logistics}{: Supply Chain Planning, Resource Allocation, Fortification Maintenance, Convoy Scheduling} \\
    \textbf{Tools \& Equipment}{: Longclaw (Valyrian steel), Dragonglass, Longbow, Scorpion Ballista, Signal Fires}
  }
\end{itemize}

%-----------ACHIEVEMENTS-----------
% Tip: keep to 2-4 items with a clear result, a date, and proof (rank, placement, or link).
\section{Achievements}
\resumeSubHeadingListStart
    \resumeSubheading
    {Battle of Castle Black -- Defensive Command}{\href{https://example.com/archive/castle-black}{\underline{Maester's Record}}}
    {Held the Castle Black gate against a force of 100,000}{}
    \resumeItemListStart
      \resumeItem{Directed a defence of \textbf{about 100 defenders} against a force over \textbf{100x larger}, holding the gate until reinforcements arrived.}
    \resumeItemListEnd
  \resumeSubheading
    {Battle of the Bastards -- Field Command}{300 AC}
    {Victor}{}
    \resumeItemListStart
      \resumeItem{Led a coalition army of \textbf{2,000+ soldiers} to retake Winterfell from a larger enemy force, reclaiming the ancestral seat of the North}
    \resumeItemListEnd
  \resumeSubheading
    {King in the North -- Elected Leadership}{300 AC}
    {Elected by a council of Northern lords}{}
    \resumeItemListStart
      \resumeItem{Won a unanimous council vote after uniting \textbf{10+ Northern houses} behind a single defence strategy during an existential threat, and \textbf{later chose to hand leadership} to a better-qualified successor.}
    \resumeItemListEnd
\resumeSubHeadingListEnd
\end{document}`
