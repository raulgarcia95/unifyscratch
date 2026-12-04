import projectData from './project-data';

/* eslint-disable import/no-unresolved */
import popWav from '!arraybuffer-loader!./83a9787d4cb6f3b7632b4ddfebf74367.wav?';
import meowWav from '!arraybuffer-loader!./83c36d806dc92327b9e7049a565c6bff.wav?';
import backdrop from '!raw-loader!./cd21514d0531fdffb22204e0ec5ed84a.svg?';
import robotCostume from '!arraybuffer-loader!./unifiscratch-robot.png?';
import robotCostume2 from '!arraybuffer-loader!./unifiscratch-robot-2.png?';
import robotCostume3 from '!arraybuffer-loader!./unifiscratch-robot-3.png?';
/* eslint-enable import/no-unresolved */

const defaultProject = translator => {
    let _TextEncoder;
    if (typeof TextEncoder === 'undefined') {
        _TextEncoder = require('fastestsmallesttextencoderdecoder').TextEncoder;
    } else {
        _TextEncoder = TextEncoder;
    }
    const encoder = new _TextEncoder();

    const projectJson = projectData(translator);
    return [{
        id: 0,
        assetType: 'Project',
        dataFormat: 'JSON',
        data: JSON.stringify(projectJson)
    }, {
        id: '83a9787d4cb6f3b7632b4ddfebf74367',
        assetType: 'Sound',
        dataFormat: 'WAV',
        data: new Uint8Array(popWav)
    }, {
        id: '83c36d806dc92327b9e7049a565c6bff',
        assetType: 'Sound',
        dataFormat: 'WAV',
        data: new Uint8Array(meowWav)
    }, {
        id: 'cd21514d0531fdffb22204e0ec5ed84a',
        assetType: 'ImageVector',
        dataFormat: 'SVG',
        data: encoder.encode(backdrop)
    }, {
        id: '78a25e466a93deb36a958253efaeaccd',
        assetType: 'ImageBitmap',
        dataFormat: 'PNG',
        data: new Uint8Array(robotCostume)
    }, {
        id: '3ea938d1d9b07249a5b8c5f8961dc9d1',
        assetType: 'ImageBitmap',
        dataFormat: 'PNG',
        data: new Uint8Array(robotCostume2)
    }, {
        id: '7f1b6bf30cd08f428ec039653d29fd8d',
        assetType: 'ImageBitmap',
        dataFormat: 'PNG',
        data: new Uint8Array(robotCostume3)
    }];
};

export default defaultProject;
