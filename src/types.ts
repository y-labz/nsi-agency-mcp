export interface Section {
	number: number;
	title: string;
	text: string;
	/** Start time in the published video, e.g. "3:13", when known. */
	start: string | null;
}

export interface Episode {
	number: number;
	title: string;
	summary: string;
	duration: string | null;
	published: string | null;
	video: string | null;
	credits: string[];
	intro: string;
	sections: Section[];
	openQuestions: string[];
	/** The whole transcript as markdown, without front matter. */
	markdown: string;
}
