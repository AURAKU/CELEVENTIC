export interface InvitationMediaLimits {
  minPhotos: number;
  maxPhotos: number;
  minVideos: number;
  maxVideos: number;
  maxImageBytes: number;
  maxVideoBytes: number;
  allowVideoBackground: boolean;
  allowSlideshowVideo: boolean;
}

const DEFAULT_LIMITS: InvitationMediaLimits = {
  minPhotos: 5,
  maxPhotos: 7,
  minVideos: 3,
  maxVideos: 5,
  maxImageBytes: 10 * 1024 * 1024,
  maxVideoBytes: 50 * 1024 * 1024,
  allowVideoBackground: true,
  allowSlideshowVideo: true,
};

export { DEFAULT_LIMITS as DEFAULT_INVITATION_MEDIA_LIMITS };
