#include <opencv2/objdetect/aruco_detector.hpp>
#import "Detector.h"
CGRect BoardRegion(CVPixelBufferRef buffer) {
    if (!CVPixelBufferIsPlanar(buffer) || CVPixelBufferLockBaseAddress(buffer,kCVPixelBufferLock_ReadOnly)) return CGRectNull;
    CGRect result = CGRectNull;
    try {
        cv::Mat gray((int)CVPixelBufferGetHeightOfPlane(buffer,0),
                     (int)CVPixelBufferGetWidthOfPlane(buffer,0),CV_8UC1,
                     CVPixelBufferGetBaseAddressOfPlane(buffer,0),
                     CVPixelBufferGetBytesPerRowOfPlane(buffer,0));
        static cv::aruco::ArucoDetector detector(cv::aruco::getPredefinedDictionary(cv::aruco::DICT_4X4_50));
        std::vector<int> ids;
        std::vector<std::vector<cv::Point2f>> corners;
        detector.detectMarkers(gray,corners,ids);
        int mask=0;
        CGRect box=CGRectNull;
        for(size_t i=0;i<ids.size();++i) {
            if(ids[i]!=0 && ids[i]!=1) continue;
            mask |= 1<<ids[i];
            for(auto p:corners[i])
                box=CGRectUnion(box,CGRectMake(p.x/gray.cols,p.y/gray.rows,0.0001,0.0001));
        }
        if(mask==3) result=box;
    } catch(const cv::Exception&) {}
    CVPixelBufferUnlockBaseAddress(buffer,kCVPixelBufferLock_ReadOnly);
    return result;
}
